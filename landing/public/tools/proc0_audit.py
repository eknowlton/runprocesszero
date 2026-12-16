#!/usr/bin/env python3
"""
Process Zero (proc0) — Local Business Security & Setup Audit Tool
Zero-dependency Python 3 script for business owners and local technicians.

Read-only checks across:
  - Email authentication (MX, SPF, DMARC, common DKIM, MTA-STS)
  - Website & SSL hygiene (HTTPS redirect, cert expiry, TLS version, headers)
  - DNS & perimeter hints (NS redundancy, CAA, passive remote-access DNS)
  - Local office LAN & workstation posture (--lan): gateway ports, DNS speed,
    OS firewall status, listening service checks, and disk space.

Only run --lan against networks and computers you own or have permission to audit.
"""

from __future__ import annotations

import argparse
import datetime as dt
import ipaddress
import json
import os
import platform
import re
import shutil
import socket
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import asdict, dataclass
from typing import Any


SITE_DOMAIN = os.environ.get("PROC0_DOMAIN", "runprocesszero.com").strip() or "runprocesszero.com"
USER_AGENT = f"proc0-audit-cli/1.0 (+https://{SITE_DOMAIN})"
COMMON_DKIM_SELECTORS = ["selector1", "selector2", "google", "default", "k1", "s1", "dkim"]
REMOTE_ACCESS_SUBS = ["vpn", "remote", "rdp", "citrix", "ftp"]


@dataclass
class CheckResult:
    id: str
    pillar: str  # proc0/sec | proc0/net | proc0/sys
    label: str
    status: str  # pass | warn | fail | info
    summary: str
    recommendation: str = ""
    detail: str = ""


def normalize_domain(raw: str) -> str | None:
    val = raw.strip().lower()
    if not val:
        return None
    if "@" in val and "://" not in val:
        val = val.split("@")[-1]
    if "://" in val:
        parsed = urllib.parse.urlparse(val)
        val = parsed.hostname or ""
    else:
        val = val.split("/")[0].split("?")[0].split("#")[0].split(":")[0]
    val = val.rstrip(".")
    if val.startswith("www."):
        val = val[4:]
    if not re.match(r"^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$", val):
        return None
    return val


def doh_query(name: str, qtype: str) -> list[str]:
    """Query DNS over HTTPS (Cloudflare with Google fallback) with zero external deps."""
    type_map = {"A": 1, "NS": 2, "CNAME": 5, "MX": 15, "TXT": 16, "AAAA": 28, "CAA": 257}
    expected_code = type_map.get(qtype.upper())
    urls = [
        f"https://cloudflare-dns.com/dns-query?name={urllib.parse.quote(name)}&type={qtype}",
        f"https://dns.google/resolve?name={urllib.parse.quote(name)}&type={qtype}",
    ]
    for url in urls:
        req = urllib.request.Request(url, headers={"Accept": "application/dns-json", "User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=4.5) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="replace"))
                answers = data.get("Answer") or []
                results: list[str] = []
                for ans in answers:
                    if expected_code is not None and ans.get("type") not in (None, expected_code):
                        continue
                    raw_val = str(ans.get("data", "")).strip()
                    if not raw_val:
                        continue
                    if qtype.upper() == "TXT" and '"' in raw_val:
                        raw_val = re.sub(r'"\s*"', "", raw_val).strip('"')
                    results.append(raw_val)
                return results
        except Exception:
            continue
    return []


def detect_mail_provider(mx_hosts: list[str]) -> str:
    joined = " ".join(mx_hosts).lower()
    if not joined:
        return "None detected"
    if "outlook.com" in joined:
        return "Microsoft 365"
    if "google.com" in joined or "googlemail.com" in joined:
        return "Google Workspace"
    if "pphosted.com" in joined:
        return "Proofpoint"
    if "mimecast.com" in joined:
        return "Mimecast"
    if "barracudanetworks.com" in joined:
        return "Barracuda"
    if "zoho.com" in joined:
        return "Zoho Mail"
    return mx_hosts[0]


def inspect_tls(host: str) -> dict[str, Any]:
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((host, 443), timeout=4.5) as sock:
            with ctx.wrap_socket(sock, server_hostname=host) as ssock:
                cert = ssock.getpeercert() or {}
                protocol = ssock.version() or "TLS"
                not_after = cert.get("notAfter")
                days_left = None
                if not_after:
                    expiry = dt.datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=dt.timezone.utc)
                    days_left = (expiry - dt.datetime.now(dt.timezone.utc)).days
                issuer_parts = dict(x[0] for x in cert.get("issuer", [])) if cert.get("issuer") else {}
                issuer = issuer_parts.get("organizationName") or issuer_parts.get("commonName") or "Unknown CA"
                return {
                    "reachable": True,
                    "authorized": True,
                    "protocol": protocol,
                    "issuer": issuer,
                    "days_remaining": days_left,
                    "valid_to": not_after or "",
                }
    except ssl.SSLCertVerificationError as err:
        return {"reachable": True, "authorized": False, "error": str(err)}
    except Exception as err:
        return {"reachable": False, "authorized": False, "error": str(err)}


class NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: urllib.request.Request, fp: Any, code: int, msg: str, headers: Any, newurl: str) -> None:
        return None


def fetch_no_redirect(url: str) -> tuple[int | None, dict[str, str]]:
    opener = urllib.request.build_opener(NoRedirectHandler())
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with opener.open(req, timeout=4.5) as resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, hdrs
    except urllib.error.HTTPError as err:
        hdrs = {k.lower(): v for k, v in (err.headers.items() if err.headers else [])}
        return err.code, hdrs
    except Exception:
        return None, {}


def audit_domain(domain: str) -> tuple[list[CheckResult], dict[str, Any]]:
    checks: list[CheckResult] = []
    meta: dict[str, Any] = {"domain": domain}

    mx_raw = doh_query(domain, "MX")
    mx_pairs: list[tuple[int, str]] = []
    for entry in mx_raw:
        parts = entry.split()
        if len(parts) >= 2 and parts[0].isdigit():
            mx_pairs.append((int(parts[0]), parts[1].rstrip(".")))
        else:
            mx_pairs.append((10, entry.rstrip(".")))
    mx_pairs.sort(key=lambda x: x[0])
    mx_hosts = [h for _, h in mx_pairs]
    mail_provider = detect_mail_provider(mx_hosts)
    meta["mail_provider"] = mail_provider

    if not mx_hosts:
        checks.append(
            CheckResult(
                id="email-mx",
                pillar="proc0/sec",
                label="Mail Exchange (MX)",
                status="info",
                summary="No MX records found on this domain.",
                recommendation="If this domain does not receive email, publish a null MX and strict SPF (-all).",
            )
        )
    else:
        checks.append(
            CheckResult(
                id="email-mx",
                pillar="proc0/sec",
                label="Mail Exchange (MX)",
                status="pass",
                summary=f"Mail routes through {mail_provider} ({len(mx_hosts)} MX record(s)).",
                detail=", ".join(mx_hosts),
            )
        )

    txts = doh_query(domain, "TXT")
    spfs = [t for t in txts if t.lower().startswith("v=spf1")]
    if not spfs:
        checks.append(
            CheckResult(
                id="email-spf",
                pillar="proc0/sec",
                label="SPF Sender Policy",
                status="fail",
                summary="No SPF record found. Scammers can try forging emails from your domain.",
                recommendation="Publish one v=spf1 TXT record authorizing your mail host and ending with ~all or -all.",
            )
        )
    elif len(spfs) > 1:
        checks.append(
            CheckResult(
                id="email-spf",
                pillar="proc0/sec",
                label="SPF Sender Policy",
                status="fail",
                summary=f"Found {len(spfs)} SPF records; multiple SPF records invalidate SPF checks.",
                recommendation="Consolidate all authorized senders into a single v=spf1 TXT record.",
                detail=" | ".join(spfs),
            )
        )
    else:
        spf = spfs[0]
        low = spf.lower()
        if "+all" in low:
            checks.append(
                CheckResult(
                    id="email-spf",
                    pillar="proc0/sec",
                    label="SPF Sender Policy",
                    status="fail",
                    summary="SPF ends with +all, allowing any server globally to send as your domain.",
                    recommendation="Change +all to ~all or -all immediately.",
                    detail=spf,
                )
            )
        elif "?all" in low or ("~all" not in low and "-all" not in low):
            checks.append(
                CheckResult(
                    id="email-spf",
                    pillar="proc0/sec",
                    label="SPF Sender Policy",
                    status="warn",
                    summary="SPF record lacks a firm ~all or -all ending policy.",
                    recommendation="Update SPF to end with ~all or -all.",
                    detail=spf,
                )
            )
        else:
            checks.append(
                CheckResult(
                    id="email-spf",
                    pillar="proc0/sec",
                    label="SPF Sender Policy",
                    status="pass",
                    summary="Valid SPF policy configured.",
                    detail=spf,
                )
            )

    dmarcs = [t for t in doh_query(f"_dmarc.{domain}", "TXT") if t.lower().startswith("v=dmarc1")]
    if not dmarcs:
        checks.append(
            CheckResult(
                id="email-dmarc",
                pillar="proc0/sec",
                label="DMARC Enforcement",
                status="fail",
                summary="No DMARC record found. Required by most third-party compliance standards.",
                recommendation="Add a _dmarc TXT record (start with p=none + rua=, then move to p=quarantine or p=reject).",
            )
        )
    else:
        dmarc = dmarcs[0]
        m = re.search(r"\bp=(none|quarantine|reject)\b", dmarc.lower())
        pol = m.group(1) if m else "unknown"
        if pol == "none":
            checks.append(
                CheckResult(
                    id="email-dmarc",
                    pillar="proc0/sec",
                    label="DMARC Enforcement",
                    status="warn",
                    summary="DMARC is in monitoring-only mode (p=none); spoofed mail is still delivered.",
                    recommendation="Move DMARC policy to p=quarantine or p=reject once legitimate senders are verified.",
                    detail=dmarc,
                )
            )
        elif pol in ("quarantine", "reject"):
            checks.append(
                CheckResult(
                    id="email-dmarc",
                    pillar="proc0/sec",
                    label="DMARC Enforcement",
                    status="pass",
                    summary=f"DMARC actively enforced (p={pol}).",
                    detail=dmarc,
                )
            )
        else:
            checks.append(
                CheckResult(
                    id="email-dmarc",
                    pillar="proc0/sec",
                    label="DMARC Enforcement",
                    status="warn",
                    summary="DMARC record exists, but policy could not be parsed cleanly.",
                    detail=dmarc,
                )
            )

    dkim_hits: list[str] = []
    for sel in COMMON_DKIM_SELECTORS:
        host = f"{sel}._domainkey.{domain}"
        if doh_query(host, "CNAME") or any("p=" in t.lower() for t in doh_query(host, "TXT")):
            dkim_hits.append(sel)
    if dkim_hits:
        checks.append(
            CheckResult(
                id="email-dkim",
                pillar="proc0/sec",
                label="DKIM Mail Signing",
                status="pass",
                summary=f"DKIM selector(s) detected: {', '.join(dkim_hits)}.",
            )
        )
    else:
        checks.append(
            CheckResult(
                id="email-dkim",
                pillar="proc0/sec",
                label="DKIM Mail Signing",
                status="warn",
                summary="No common DKIM selector detected publicly (custom selectors may still exist).",
                recommendation="Verify DKIM signing is enabled in Microsoft 365 / Google Workspace.",
            )
        )

    mta_sts = any("v=stsv1" in t.lower() for t in doh_query(f"_mta-sts.{domain}", "TXT"))
    checks.append(
        CheckResult(
            id="email-mta-sts",
            pillar="proc0/sec",
            label="MTA-STS Mail TLS",
            status="pass" if mta_sts else "info",
            summary="MTA-STS published for encrypted mail delivery." if mta_sts else "No MTA-STS record published (optional).",
        )
    )

    ns = [n.rstrip(".") for n in doh_query(domain, "NS")]
    meta["nameservers"] = ns
    checks.append(
        CheckResult(
            id="net-ns",
            pillar="proc0/net",
            label="DNS Nameserver Redundancy",
            status="pass" if len(ns) >= 2 else ("warn" if len(ns) == 1 else "fail"),
            summary=f"{len(ns)} authoritative nameserver(s) active." if ns else "No NS records retrieved.",
            detail=", ".join(ns),
        )
    )

    caa = doh_query(domain, "CAA")
    checks.append(
        CheckResult(
            id="net-caa",
            pillar="proc0/net",
            label="SSL Issuance Lock (CAA)",
            status="pass" if caa else "info",
            summary="CAA record restricts SSL certificate issuance." if caa else "No CAA record set.",
            recommendation="" if caa else "Add a CAA record authorizing only your SSL certificate provider.",
            detail=", ".join(caa),
        )
    )

    exposed: list[str] = []
    for sub in REMOTE_ACCESS_SUBS:
        fqdn = f"{sub}.{domain}"
        ips = doh_query(fqdn, "A")
        if ips:
            exposed.append(f"{fqdn} ({ips[0]})")
    if exposed:
        checks.append(
            CheckResult(
                id="net-remote-dns",
                pillar="proc0/net",
                label="Public Remote-Access Hostnames",
                status="warn",
                summary=f"Found public DNS records for {len(exposed)} remote-access hostname(s).",
                recommendation="Ensure exposed portals enforce MFA and aren't forgotten legacy systems.",
                detail=", ".join(exposed),
            )
        )
    else:
        checks.append(
            CheckResult(
                id="net-remote-dns",
                pillar="proc0/net",
                label="Public Remote-Access Hostnames",
                status="pass",
                summary="No common remote-access hostnames (vpn/rdp/ftp) found in public DNS.",
            )
        )

    a_apex = doh_query(domain, "A")
    a_www = doh_query(f"www.{domain}", "A")
    web_host = domain if a_apex else (f"www.{domain}" if a_www else None)
    if not web_host:
        checks.append(
            CheckResult(
                id="sys-web",
                pillar="proc0/sys",
                label="Website Reachability",
                status="info",
                summary=f"No public A record found for {domain} or www.{domain}.",
            )
        )
    else:
        tls_info = inspect_tls(web_host)
        if not tls_info.get("reachable"):
            checks.append(
                CheckResult(
                    id="sys-tls",
                    pillar="proc0/sys",
                    label="HTTPS / SSL Certificate",
                    status="fail",
                    summary=f"Could not connect to {web_host}:443 over TLS.",
                    recommendation="Confirm SSL is installed and port 443 is open.",
                    detail=str(tls_info.get("error", "")),
                )
            )
        elif not tls_info.get("authorized"):
            checks.append(
                CheckResult(
                    id="sys-tls",
                    pillar="proc0/sys",
                    label="HTTPS / SSL Certificate",
                    status="fail",
                    summary="SSL certificate failed trust verification (expired or self-signed).",
                    recommendation="Renew or replace the SSL certificate immediately.",
                    detail=str(tls_info.get("error", "")),
                )
            )
        else:
            days = tls_info.get("days_remaining")
            status = "warn" if isinstance(days, int) and days < 21 else "pass"
            checks.append(
                CheckResult(
                    id="sys-tls",
                    pillar="proc0/sys",
                    label="HTTPS / SSL Certificate",
                    status=status,
                    summary=f"Valid SSL ({days} days remaining) via {tls_info.get('protocol')}.",
                    recommendation="Check automated certificate renewal." if status == "warn" else "",
                    detail=f"Issuer: {tls_info.get('issuer')} | Expires: {tls_info.get('valid_to')}",
                )
            )

        http_status, http_hdrs = fetch_no_redirect(f"http://{web_host}/")
        if http_status is None:
            checks.append(
                CheckResult(
                    id="sys-redirect",
                    pillar="proc0/sys",
                    label="HTTP -> HTTPS Redirect",
                    status="info",
                    summary="Port 80 HTTP did not respond (HTTPS-only or firewalled).",
                )
            )
        elif 300 <= http_status < 400 and http_hdrs.get("location", "").lower().startswith("https://"):
            checks.append(
                CheckResult(
                    id="sys-redirect",
                    pillar="proc0/sys",
                    label="HTTP -> HTTPS Redirect",
                    status="pass",
                    summary=f"Plain HTTP redirects cleanly to HTTPS ({http_status}).",
                )
            )
        else:
            checks.append(
                CheckResult(
                    id="sys-redirect",
                    pillar="proc0/sys",
                    label="HTTP -> HTTPS Redirect",
                    status="warn",
                    summary=f"HTTP returned status {http_status} instead of redirecting directly to HTTPS.",
                    recommendation="Configure a 301/308 HTTP-to-HTTPS redirect.",
                )
            )

        https_status, https_hdrs = fetch_no_redirect(f"https://{web_host}/")
        if https_status is not None and 300 <= https_status < 400 and "location" in https_hdrs:
            loc = urllib.parse.urljoin(f"https://{web_host}/", https_hdrs["location"])
            parsed_loc = urllib.parse.urlparse(loc)
            if parsed_loc.scheme == "https" and parsed_loc.hostname in (domain, f"www.{domain}"):
                _, https_hdrs = fetch_no_redirect(loc)

        if not https_hdrs:
            checks.append(
                CheckResult(
                    id="sys-headers",
                    pillar="proc0/sys",
                    label="Website Security Headers",
                    status="warn",
                    summary="Could not inspect HTTPS response headers.",
                )
            )
        else:
            checks_present = []
            checks_missing = []
            if "strict-transport-security" in https_hdrs:
                checks_present.append("HSTS")
            else:
                checks_missing.append("Strict-Transport-Security")
            if https_hdrs.get("x-content-type-options", "").lower() == "nosniff":
                checks_present.append("nosniff")
            else:
                checks_missing.append("X-Content-Type-Options")
            csp = https_hdrs.get("content-security-policy", "")
            if "x-frame-options" in https_hdrs or "frame-ancestors" in csp.lower():
                checks_present.append("Clickjacking lock")
            else:
                checks_missing.append("X-Frame-Options")
            if "referrer-policy" in https_hdrs:
                checks_present.append("Referrer-Policy")
            else:
                checks_missing.append("Referrer-Policy")

            checks.append(
                CheckResult(
                    id="sys-headers",
                    pillar="proc0/sys",
                    label="Website Security Headers",
                    status="pass" if not checks_missing else "warn",
                    summary=(
                        f"Core headers active ({', '.join(checks_present)})."
                        if not checks_missing
                        else f"Missing headers: {', '.join(checks_missing)}."
                    ),
                    recommendation="" if not checks_missing else "Add missing security headers in web server/CDN config.",
                )
            )
            if "x-powered-by" in https_hdrs:
                checks.append(
                    CheckResult(
                        id="sys-powered-by",
                        pillar="proc0/sys",
                        label="Server Stack Disclosure",
                        status="info",
                        summary=f"Site exposes X-Powered-By: {https_hdrs['x-powered-by']}.",
                        recommendation="Disable X-Powered-By header to reduce automated fingerprinting.",
                    )
                )

    return checks, meta


def detect_default_gateway() -> str | None:
    sys_name = platform.system().lower()
    try:
        if sys_name == "linux":
            out = subprocess.check_output(["ip", "route", "show", "default"], text=True, timeout=3)
            m = re.search(r"default via ([0-9.]+)", out)
            if m:
                return m.group(1)
        elif sys_name == "darwin":
            out = subprocess.check_output(["route", "-n", "get", "default"], text=True, timeout=3)
            m = re.search(r"gateway:\s*([0-9.]+)", out)
            if m:
                return m.group(1)
        elif sys_name == "windows":
            out = subprocess.check_output(["route", "print", "0.0.0.0"], text=True, timeout=3)
            for line in out.splitlines():
                parts = line.split()
                if len(parts) >= 4 and parts[0] == "0.0.0.0" and parts[1] == "0.0.0.0":
                    return parts[2]
    except Exception:
        pass
    return None


def check_tcp_port(ip: str, port: int, timeout: float = 0.6) -> bool:
    try:
        with socket.create_connection((ip, port), timeout=timeout):
            return True
    except Exception:
        return False


def check_os_firewall() -> CheckResult:
    sys_name = platform.system().lower()
    try:
        if sys_name == "linux":
            if shutil.which("ufw"):
                out = subprocess.check_output(["ufw", "status"], text=True, stderr=subprocess.STDOUT, timeout=3)
                if "Status: active" in out:
                    return CheckResult("lan-fw", "proc0/sec", "Host OS Firewall", "pass", "UFW firewall is active.")
                if "Status: inactive" in out:
                    return CheckResult(
                        "lan-fw",
                        "proc0/sec",
                        "Host OS Firewall",
                        "warn",
                        "UFW firewall is inactive.",
                        recommendation="Enable host firewall (ufw enable) after verifying SSH/required rules.",
                    )
            if shutil.which("firewall-cmd"):
                out = subprocess.check_output(["firewall-cmd", "--state"], text=True, stderr=subprocess.STDOUT, timeout=3)
                if "running" in out.lower():
                    return CheckResult("lan-fw", "proc0/sec", "Host OS Firewall", "pass", "firewalld is active.")
        elif sys_name == "darwin":
            out = subprocess.check_output(
                ["/usr/libexec/ApplicationFirewall/socketfilterfw", "--getglobalstate"],
                text=True,
                stderr=subprocess.STDOUT,
                timeout=3,
            )
            if "enabled" in out.lower():
                return CheckResult("lan-fw", "proc0/sec", "Host OS Firewall", "pass", "macOS Application Firewall is enabled.")
            return CheckResult(
                "lan-fw",
                "proc0/sec",
                "Host OS Firewall",
                "warn",
                "macOS Application Firewall is disabled.",
                recommendation="Turn on the macOS Firewall under System Settings -> Network -> Firewall.",
            )
        elif sys_name == "windows":
            out = subprocess.check_output(["netsh", "advfirewall", "show", "allprofiles", "state"], text=True, timeout=3)
            offs = len(re.findall(r"\bOFF\b", out, re.I))
            ons = len(re.findall(r"\bON\b", out, re.I))
            if ons >= 1 and offs == 0:
                return CheckResult("lan-fw", "proc0/sec", "Host OS Firewall", "pass", "Windows Defender Firewall is ON for all profiles.")
            if offs > 0:
                return CheckResult(
                    "lan-fw",
                    "proc0/sec",
                    "Host OS Firewall",
                    "warn",
                    "One or more Windows Firewall profiles appear OFF.",
                    recommendation="Turn on Windows Defender Firewall for Domain, Private, and Public profiles.",
                )
    except Exception:
        pass
    return CheckResult(
        "lan-fw",
        "proc0/sec",
        "Host OS Firewall",
        "info",
        f"Could not read firewall state without elevated privileges ({platform.system()}).",
    )


def audit_local_lan() -> tuple[list[CheckResult], dict[str, Any]]:
    checks: list[CheckResult] = []
    meta: dict[str, Any] = {"os": f"{platform.system()} {platform.release()}", "hostname": socket.gethostname()}

    # Primary local IP
    local_ip = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(1.0)
        s.connect(("1.1.1.1", 53))
        local_ip = s.getsockname()[0]
        s.close()
    except Exception:
        pass
    meta["local_ip"] = local_ip or "unknown"

    # Gateway check
    gw = detect_default_gateway()
    meta["gateway"] = gw or "not detected"
    if not gw:
        checks.append(
            CheckResult(
                id="lan-gw",
                pillar="proc0/net",
                label="Office Router / Gateway",
                status="info",
                summary="Could not automatically detect the default gateway IP on this OS.",
            )
        )
    else:
        try:
            is_priv = ipaddress.ip_address(gw).is_private
        except ValueError:
            is_priv = False

        if not is_priv:
            checks.append(
                CheckResult(
                    id="lan-gw",
                    pillar="proc0/net",
                    label="Office Router / Gateway",
                    status="info",
                    summary=f"Detected gateway {gw} (non-RFC1918 address; skipping local router port check).",
                )
            )
        else:
            risky_ports = {
                21: "FTP (unencrypted)",
                23: "Telnet (cleartext admin)",
                80: "HTTP router admin (unencrypted)",
                445: "SMB file sharing on router",
                3389: "RDP",
                8080: "Alt HTTP admin",
            }
            open_risky = [f"{p} ({desc})" for p, desc in risky_ports.items() if check_tcp_port(gw, p)]
            if open_risky:
                has_critical = any(p.startswith(("21 ", "23 ", "445 ", "3389 ")) for p in open_risky)
                checks.append(
                    CheckResult(
                        id="lan-gw",
                        pillar="proc0/net",
                        label=f"Office Router / Gateway ({gw})",
                        status="fail" if has_critical else "warn",
                        summary=f"Gateway {gw} has open port(s): {', '.join(open_risky)}.",
                        recommendation="Disable Telnet/FTP/SMB on the router, use HTTPS-only admin, and ensure remote WAN management is off.",
                    )
                )
            else:
                checks.append(
                    CheckResult(
                        id="lan-gw",
                        pillar="proc0/net",
                        label=f"Office Router / Gateway ({gw})",
                        status="pass",
                        summary=f"Gateway {gw} has no legacy insecure ports (FTP/Telnet/HTTP/SMB) open on LAN.",
                    )
                )

    # Local workstation listening ports sanity check
    host_ports = {21: "FTP", 23: "Telnet", 445: "SMB", 3389: "RDP", 5900: "VNC"}
    host_open = [f"{p} ({name})" for p, name in host_ports.items() if check_tcp_port("127.0.0.1", p, timeout=0.35)]
    if host_open:
        checks.append(
            CheckResult(
                id="lan-host-ports",
                pillar="proc0/sec",
                label="This Computer's Listening Services",
                status="warn",
                summary=f"This machine is listening locally on: {', '.join(host_open)}.",
                recommendation="Confirm file sharing/remote desktop is intentional, restricted by firewall, and never port-forwarded from the internet.",
            )
        )
    else:
        checks.append(
            CheckResult(
                id="lan-host-ports",
                pillar="proc0/sec",
                label="This Computer's Listening Services",
                status="pass",
                summary="No risky legacy remote-access or file-sharing services listening locally.",
            )
        )

    # DNS latency check
    t0 = time.perf_counter()
    try:
        socket.getaddrinfo(SITE_DOMAIN, 443)
        ms = round((time.perf_counter() - t0) * 1000, 1)
        checks.append(
            CheckResult(
                id="lan-dns-speed",
                pillar="proc0/net",
                label="Office DNS Resolver Speed",
                status="pass" if ms < 250 else "warn",
                summary=f"System DNS resolved in {ms} ms.",
                recommendation="" if ms < 250 else "Slow DNS makes the whole office feel sluggish; consider Cloudflare (1.1.1.1) or Quad9.",
            )
        )
    except Exception:
        checks.append(
            CheckResult(
                id="lan-dns-speed",
                pillar="proc0/net",
                label="Office DNS Resolver Speed",
                status="warn",
                summary="System DNS lookup timed out or offline.",
            )
        )

    # Host OS firewall
    checks.append(check_os_firewall())

    # Disk space check
    try:
        root_path = os.path.abspath(os.sep)
        usage = shutil.disk_usage(root_path)
        pct_used = round((usage.used / usage.total) * 100, 1)
        free_gb = round(usage.free / (1024**3), 1)
        checks.append(
            CheckResult(
                id="lan-disk",
                pillar="proc0/sys",
                label="Local System Disk Space",
                status="fail" if pct_used >= 92 else ("warn" if pct_used >= 82 else "pass"),
                summary=f"{pct_used}% used ({free_gb} GB free on {root_path}).",
                recommendation="Free up space soon—full disks break OS updates and local backups." if pct_used >= 82 else "",
            )
        )
    except Exception:
        pass

    return checks, meta


def compute_score(checks: list[CheckResult]) -> tuple[int, dict[str, int]]:
    counts = {"pass": 0, "warn": 0, "fail": 0, "info": 0}
    earned = 0.0
    possible = 0
    for c in checks:
        counts[c.status] = counts.get(c.status, 0) + 1
        if c.status == "pass":
            earned += 1.0
            possible += 1
        elif c.status == "warn":
            earned += 0.45
            possible += 1
        elif c.status == "fail":
            possible += 1
    score = 100 if possible == 0 else round((earned / possible) * 100)
    return score, counts


def render_markdown(report: dict[str, Any]) -> str:
    lines = [
        "# Process Zero (`proc0`) — Business Readiness Report",
        "",
        f"- **Generated:** {report['checked_at']}",
        f"- **Score:** {report['score']} / 100 ({report['counts']['pass']} pass, {report['counts']['warn']} warn, {report['counts']['fail']} fail)",
    ]
    if "domain_meta" in report:
        dm = report["domain_meta"]
        lines.append(f"- **Domain:** `{dm['domain']}` | **Mail:** {dm.get('mail_provider', 'n/a')}")
    if "lan_meta" in report:
        lm = report["lan_meta"]
        lines.append(f"- **Host / LAN:** `{lm.get('hostname')}` ({lm.get('local_ip')}) | **Gateway:** `{lm.get('gateway')}`")
    lines.extend(["", "## Findings", ""])
    for c in report["checks"]:
        badge = c["status"].upper()
        lines.append(f"- **[{badge}] ({c['pillar']}) {c['label']}:** {c['summary']}")
        if c.get("recommendation"):
            lines.append(f"  - *Fix:* {c['recommendation']}")
        if c.get("detail"):
            lines.append(f"  - *Detail:* `{c['detail']}`")
    lines.extend(["", "---", f"*Generated locally with `proc0_audit.py` — {SITE_DOMAIN}*"])
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Process Zero (proc0) — Read-only Business Email, Website & Office LAN Audit Tool"
    )
    parser.add_argument("--domain", help="Business domain to inspect (e.g., yourcompany.com)")
    parser.add_argument("--lan", action="store_true", help="Inspect local office network gateway, DNS, firewall & host")
    parser.add_argument("--json", dest="json_path", help="Write full results to a JSON file")
    parser.add_argument("--markdown", dest="md_path", help="Write plain-English Markdown report to a file")
    args = parser.parse_args()

    if not args.domain and not args.lan:
        parser.print_help()
        print("\nExample: python3 proc0_audit.py --domain yourcompany.com --lan")
        return 1

    all_checks: list[CheckResult] = []
    report: dict[str, Any] = {
        "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }

    if args.domain:
        domain = normalize_domain(args.domain)
        if not domain:
            print(f"[ERR] Invalid domain: {args.domain}", file=sys.stderr)
            return 2
        print(f"\n==> Running public email, DNS & website check for {domain} ...")
        d_checks, d_meta = audit_domain(domain)
        all_checks.extend(d_checks)
        report["domain_meta"] = d_meta

    if args.lan:
        print("\n==> Running local office network & workstation check (read-only) ...")
        l_checks, l_meta = audit_local_lan()
        all_checks.extend(l_checks)
        report["lan_meta"] = l_meta

    score, counts = compute_score(all_checks)
    report["score"] = score
    report["counts"] = counts
    report["checks"] = [asdict(c) for c in all_checks]

    print(f"\n=== Process Zero (proc0) Audit Summary | Score: {score}/100 ===")
    print(f"    PASS: {counts['pass']}  |  WARN: {counts['warn']}  |  FAIL: {counts['fail']}  |  INFO: {counts['info']}\n")

    for c in all_checks:
        tag = f"[{c.status.upper():4}]"
        print(f"{tag} ({c.pillar}) {c.label}")
        print(f"       {c.summary}")
        if c.recommendation:
            print(f"       FIX -> {c.recommendation}")
        if c.detail:
            print(f"       RAW -> {c.detail}")
        print()

    if args.json_path:
        with open(args.json_path, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        print(f"Saved JSON report to {args.json_path}")

    if args.md_path:
        with open(args.md_path, "w", encoding="utf-8") as f:
            f.write(render_markdown(report))
        print(f"Saved Markdown report to {args.md_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
