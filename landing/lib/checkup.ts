import * as dns from "node:dns/promises";
import * as net from "node:net";
import * as tls from "node:tls";

export type CheckPillar = "sec" | "net" | "sys";
export type CheckStatus = "pass" | "warn" | "fail" | "info";

export interface CheckItem {
  id: string;
  pillar: CheckPillar;
  label: string;
  status: CheckStatus;
  summary: string;
  recommendation?: string;
  technicalDetail?: string;
}

export interface CheckupReport {
  domain: string;
  checkedAt: string;
  score: number;
  counts: {
    pass: number;
    warn: number;
    fail: number;
    info: number;
  };
  mailProvider: string;
  nameservers: string[];
  ipv4: string[];
  ipv6: string[];
  checks: CheckItem[];
}

const HOSTNAME_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const BLOCKED_SUFFIXES = [
  ".local",
  ".internal",
  ".localhost",
  ".lan",
  ".home",
  ".arpa",
  ".localdomain",
];

export function normalizeDomain(rawInput: string): string | null {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return null;

  let host = trimmed;
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname;
    } catch {
      return null;
    }
  } else {
    host = host.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
    host = host.split(":")[0] ?? "";
  }

  host = host.replace(/\.+$/, "");
  if (host.startsWith("www.")) {
    // Keep apex vs www? Usually business owners type www.company.com when testing email+web;
    // normalize www. off for MX/SPF/DMARC apex checks while still testing web.
    host = host.slice(4);
  }

  if (net.isIP(host) !== 0) return null;
  if (!HOSTNAME_REGEX.test(host)) return null;
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return null;

  return host;
}

function ipv4ToInt(ip: string): number {
  return ip
    .split(".")
    .reduce((acc, octet) => ((acc << 8) | Number(octet)) >>> 0, 0);
}

function inCidr4(ipInt: number, base: string, prefix: number): boolean {
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (ipv4ToInt(base) & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return (
      inCidr4(n, "0.0.0.0", 8) ||
      inCidr4(n, "10.0.0.0", 8) ||
      inCidr4(n, "100.64.0.0", 10) ||
      inCidr4(n, "127.0.0.0", 8) ||
      inCidr4(n, "169.254.0.0", 16) ||
      inCidr4(n, "172.16.0.0", 12) ||
      inCidr4(n, "192.0.0.0", 24) ||
      inCidr4(n, "192.0.2.0", 24) ||
      inCidr4(n, "192.168.0.0", 16) ||
      inCidr4(n, "198.18.0.0", 15) ||
      inCidr4(n, "198.51.100.0", 24) ||
      inCidr4(n, "203.0.113.0", 24) ||
      inCidr4(n, "224.0.0.0", 4) ||
      inCidr4(n, "240.0.0.0", 4)
    );
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // ULA fc00::/7
    if (
      lower.startsWith("fe8") ||
      lower.startsWith("fe9") ||
      lower.startsWith("fea") ||
      lower.startsWith("feb")
    ) {
      return true; // link-local fe80::/10
    }
    if (lower.startsWith("ff")) return true; // multicast
    return false;
  }

  return true;
}

export async function safeDns<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await Promise.race([
      fn(),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error("DNS timeout")), 3500)
      ),
    ]);
  } catch {
    return fallback;
  }
}

export function detectMailProvider(mxHosts: string[]): string {
  const joined = mxHosts.join(" ").toLowerCase();
  if (!joined) return "None detected";
  if (joined.includes("outlook.com") || joined.includes("protection.outlook")) {
    return "Microsoft 365";
  }
  if (joined.includes("google.com") || joined.includes("googlemail.com")) {
    return "Google Workspace";
  }
  if (joined.includes("pphosted.com")) return "Proofpoint";
  if (joined.includes("mimecast.com")) return "Mimecast";
  if (joined.includes("barracudanetworks.com")) return "Barracuda";
  if (joined.includes("protonmail.ch")) return "Proton Mail";
  if (joined.includes("zoho.com")) return "Zoho Mail";
  if (joined.includes("secureserver.net")) return "GoDaddy / Legacy Mail";
  return mxHosts[0] ?? "Custom Mail Server";
}

export async function inspectTls(
  hostname: string
): Promise<{
  reachable: boolean;
  authorized: boolean;
  authError?: string;
  protocol?: string;
  issuer?: string;
  subject?: string;
  validTo?: string;
  daysRemaining?: number;
}> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      result: Awaited<ReturnType<typeof inspectTls>>
    ) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect({
      host: hostname,
      port: 443,
      servername: hostname,
      rejectUnauthorized: false,
      timeout: 4500,
    });

    socket.setTimeout(4500, () => {
      socket.destroy();
      finish({
        reachable: false,
        authorized: false,
        authError: "TLS handshake timed out",
      });
    });

    socket.on("error", (err) => {
      finish({ reachable: false, authorized: false, authError: err.message });
    });

    socket.on("secureConnect", () => {
      try {
        const cert = socket.getPeerCertificate();
        const protocol = socket.getProtocol() ?? undefined;
        const authorized = socket.authorized;
        const authError = socket.authorizationError
          ? String(socket.authorizationError)
          : undefined;

        let daysRemaining: number | undefined;
        if (cert?.valid_to) {
          const expiryMs = Date.parse(cert.valid_to);
          if (!Number.isNaN(expiryMs)) {
            daysRemaining = Math.floor(
              (expiryMs - Date.now()) / (1000 * 60 * 60 * 24)
            );
          }
        }

        const firstStr = (v: string | string[] | undefined): string | undefined =>
          Array.isArray(v) ? v[0] : v;

        const issuer =
          firstStr(cert?.issuer?.O) ||
          firstStr(cert?.issuer?.CN) ||
          "Unknown Certificate Authority";
        const subject = firstStr(cert?.subject?.CN) || hostname;

        socket.end();
        finish({
          reachable: true,
          authorized,
          authError,
          protocol,
          issuer,
          subject,
          validTo: cert?.valid_to,
          daysRemaining,
        });
      } catch (err) {
        socket.destroy();
        finish({
          reachable: false,
          authorized: false,
          authError: err instanceof Error ? err.message : "TLS inspection error",
        });
      }
    });
  });
}

export async function safeFetchHeadOrGet(
  url: string,
  method: "HEAD" | "GET" = "GET"
): Promise<Response | null> {
  try {
    return await fetch(url, {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": "proc0-init-checkup/1.0 (+https://runprocesszero.com)",
      },
    });
  } catch {
    return null;
  }
}

export async function runDomainCheckup(domain: string): Promise<CheckupReport> {
  const checks: CheckItem[] = [];

  // 1. Core DNS resolution & SSRF safety check
  const [ipv4, ipv6, nsRecords, mxRecords, txtRecords, caaRecords] =
    await Promise.all([
      safeDns(() => dns.resolve4(domain), [] as string[]),
      safeDns(() => dns.resolve6(domain), [] as string[]),
      safeDns(() => dns.resolveNs(domain), [] as string[]),
      safeDns(() => dns.resolveMx(domain), [] as { exchange: string; priority: number }[]),
      safeDns(() => dns.resolveTxt(domain), [] as string[][]),
      safeDns(() => dns.resolveCaa(domain), [] as { critical: number; issue?: string; issuewild?: string; iodef?: string }[]),
    ]);

  const allIps = [...ipv4, ...ipv6];
  const hasPrivateIp = allIps.some((ip) => isPrivateOrReservedIp(ip));

  if (hasPrivateIp) {
    throw new Error(
      "This domain resolves to a private or reserved network address and cannot be scanned."
    );
  }

  const mxHosts = mxRecords
    .slice()
    .sort((a, b) => a.priority - b.priority)
    .map((m) => m.exchange);
  const mailProvider = detectMailProvider(mxHosts);

  // --- EMAIL SECURITY (proc0/sec) ---
  if (mxHosts.length === 0) {
    checks.push({
      id: "email-mx",
      pillar: "sec",
      label: "Mail Exchange (MX) Records",
      status: "info",
      summary: "No MX records found on this domain.",
      recommendation:
        "If you do not receive email on this domain, publish a null MX and strict SPF (-all) so attackers cannot spoof it.",
    });
  } else {
    checks.push({
      id: "email-mx",
      pillar: "sec",
      label: "Mail Exchange (MX) Records",
      status: "pass",
      summary: `Mail routes through ${mailProvider} (${mxHosts.length} MX record${mxHosts.length > 1 ? "s" : ""}).`,
      technicalDetail: mxHosts.join(", "),
    });
  }

  // SPF check
  const flatTxts = txtRecords.map((chunks) => chunks.join(""));
  const spfRecords = flatTxts.filter((t) =>
    t.toLowerCase().startsWith("v=spf1")
  );

  if (spfRecords.length === 0) {
    checks.push({
      id: "email-spf",
      pillar: "sec",
      label: "SPF Sender Policy",
      status: "fail",
      summary: "No SPF record found. Anyone on the internet can try sending email pretending to be your domain.",
      recommendation:
        "Publish a single TXT record listing your authorized mail senders (e.g., Microsoft 365 or Google Workspace) ending with ~all or -all.",
    });
  } else if (spfRecords.length > 1) {
    checks.push({
      id: "email-spf",
      pillar: "sec",
      label: "SPF Sender Policy",
      status: "fail",
      summary: `Found ${spfRecords.length} separate SPF records. RFC rules require at most one—having multiple breaks SPF checks.`,
      recommendation:
        "Merge all authorized senders into a single v=spf1 TXT record.",
      technicalDetail: spfRecords.join(" | "),
    });
  } else {
    const spf = spfRecords[0] ?? "";
    const lowerSpf = spf.toLowerCase();
    const includeCount = (lowerSpf.match(/\binclude:/g) ?? []).length;

    if (lowerSpf.includes("+all")) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "fail",
        summary: "SPF record ends with +all, which allows any server worldwide to send as your domain.",
        recommendation: "Replace +all with -all (hard fail) or ~all (soft fail).",
        technicalDetail: spf,
      });
    } else if (lowerSpf.includes("?all")) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "warn",
        summary: "SPF record uses ?all (neutral), offering little protection against spoofing.",
        recommendation: "Tighten the ending qualifier to ~all or -all.",
        technicalDetail: spf,
      });
    } else if (!lowerSpf.includes("-all") && !lowerSpf.includes("~all")) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "warn",
        summary: "SPF record does not specify a clear -all or ~all policy at the end.",
        recommendation: "End your SPF record with ~all or -all.",
        technicalDetail: spf,
      });
    } else if (includeCount > 8) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "warn",
        summary: `SPF is present, but ${includeCount} include mechanisms risk hitting the 10-DNS-lookup limit.`,
        recommendation: "Audit and flatten unused third-party mail senders in your SPF record.",
        technicalDetail: spf,
      });
    } else {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "pass",
        summary: `Valid SPF policy configured (${lowerSpf.includes("-all") ? "strict -all" : "soft-fail ~all"}).`,
        technicalDetail: spf,
      });
    }
  }

  // DMARC check
  const dmarcTxts = await safeDns(
    () => dns.resolveTxt(`_dmarc.${domain}`),
    [] as string[][]
  );
  const dmarcRecords = dmarcTxts
    .map((c) => c.join(""))
    .filter((t) => t.toLowerCase().startsWith("v=dmarc1"));

  if (dmarcRecords.length === 0) {
    checks.push({
      id: "email-dmarc",
      pillar: "sec",
      label: "DMARC Enforcement",
      status: "fail",
      summary: "No DMARC record found. Cyber insurers and major mail providers now expect DMARC.",
      recommendation:
        "Add a _dmarc TXT record starting with p=none and a rua= address to monitor mail, then move to p=quarantine or p=reject.",
    });
  } else {
    const dmarc = dmarcRecords[0] ?? "";
    const lowerDmarc = dmarc.toLowerCase();
    const policyMatch = lowerDmarc.match(/\bp=(none|quarantine|reject)\b/);
    const policy = policyMatch?.[1] ?? "unknown";
    const hasRua = lowerDmarc.includes("rua=");

    if (policy === "none") {
      checks.push({
        id: "email-dmarc",
        pillar: "sec",
        label: "DMARC Enforcement",
        status: "warn",
        summary:
          "DMARC exists in monitoring-only mode (p=none), so spoofed messages are still delivered.",
        recommendation:
          "Verify legitimate mailers in your DMARC reports, then step up to p=quarantine or p=reject.",
        technicalDetail: dmarc,
      });
    } else if (policy === "quarantine" || policy === "reject") {
      checks.push({
        id: "email-dmarc",
        pillar: "sec",
        label: "DMARC Enforcement",
        status: "pass",
        summary: `DMARC is actively enforced (p=${policy})${hasRua ? " with reporting enabled" : ""}.`,
        technicalDetail: dmarc,
      });
    } else {
      checks.push({
        id: "email-dmarc",
        pillar: "sec",
        label: "DMARC Enforcement",
        status: "warn",
        summary: "DMARC record found, but policy tag could not be confirmed.",
        recommendation: "Ensure _dmarc contains a valid p=quarantine or p=reject tag.",
        technicalDetail: dmarc,
      });
    }
  }

  // DKIM common selector probe
  const commonSelectors = [
    "selector1",
    "selector2",
    "google",
    "default",
    "k1",
    "s1",
    "dkim",
  ];
  const dkimHits: string[] = [];
  await Promise.all(
    commonSelectors.map(async (sel) => {
      const host = `${sel}._domainkey.${domain}`;
      const [txts, cnames] = await Promise.all([
        safeDns(() => dns.resolveTxt(host), [] as string[][]),
        safeDns(() => dns.resolveCname(host), [] as string[]),
      ]);
      const hasKey =
        cnames.length > 0 ||
        txts.some((c) => c.join("").toLowerCase().includes("p="));
      if (hasKey) dkimHits.push(sel);
    })
  );

  if (dkimHits.length > 0) {
    checks.push({
      id: "email-dkim",
      pillar: "sec",
      label: "DKIM Mail Signing",
      status: "pass",
      summary: `DKIM signing key detected (selector${dkimHits.length > 1 ? "s" : ""}: ${dkimHits.join(", ")}).`,
      technicalDetail: dkimHits.map((s) => `${s}._domainkey.${domain}`).join(", "),
    });
  } else {
    checks.push({
      id: "email-dkim",
      pillar: "sec",
      label: "DKIM Mail Signing",
      status: "warn",
      summary:
        "No common DKIM selector (selector1, selector2, google, default) was publicly found.",
      recommendation:
        "Confirm DKIM signing is turned on in Microsoft 365 / Google Workspace (custom selectors won't show up on a standard probe).",
    });
  }

  // MTA-STS bonus check
  const mtaStsTxts = await safeDns(
    () => dns.resolveTxt(`_mta-sts.${domain}`),
    [] as string[][]
  );
  const hasMtaSts = mtaStsTxts.some((c) =>
    c.join("").toLowerCase().includes("v=stsv1")
  );
  checks.push({
    id: "email-mta-sts",
    pillar: "sec",
    label: "Inbound Mail Encryption (MTA-STS)",
    status: hasMtaSts ? "pass" : "info",
    summary: hasMtaSts
      ? "MTA-STS policy published for encrypted inbound mail delivery."
      : "No MTA-STS policy published (optional, but improves mail transport security).",
  });

  // --- DNS & INFRASTRUCTURE (proc0/net) ---
  if (nsRecords.length >= 2) {
    checks.push({
      id: "net-ns",
      pillar: "net",
      label: "DNS Nameserver Redundancy",
      status: "pass",
      summary: `${nsRecords.length} authoritative nameservers active.`,
      technicalDetail: nsRecords.join(", "),
    });
  } else if (nsRecords.length === 1) {
    checks.push({
      id: "net-ns",
      pillar: "net",
      label: "DNS Nameserver Redundancy",
      status: "warn",
      summary: "Only 1 nameserver responded—single point of failure for email and web.",
      recommendation: "Use a redundant DNS provider (e.g., Cloudflare or registrar secondary NS).",
      technicalDetail: nsRecords.join(", "),
    });
  } else {
    checks.push({
      id: "net-ns",
      pillar: "net",
      label: "DNS Nameserver Redundancy",
      status: "fail",
      summary: "Could not retrieve authoritative nameservers for this domain.",
    });
  }

  if (caaRecords.length > 0) {
    checks.push({
      id: "net-caa",
      pillar: "net",
      label: "SSL Issuance Lock (CAA)",
      status: "pass",
      summary: "CAA record restricts which Certificate Authorities can issue SSL certs for your domain.",
      technicalDetail: caaRecords
        .map((r) => r.issue || r.issuewild || r.iodef || "caa")
        .join(", "),
    });
  } else {
    checks.push({
      id: "net-caa",
      pillar: "net",
      label: "SSL Issuance Lock (CAA)",
      status: "info",
      summary: "No CAA record set. Any public Certificate Authority could issue a cert if domain validation were tricked.",
      recommendation: "Add a CAA record authorizing only your SSL issuer (e.g., Let's Encrypt or DigiCert).",
    });
  }

  // Passive DNS check for common exposed remote-access names
  const remoteNames = ["vpn", "remote", "rdp", "citrix", "ftp"];
  const exposedSubdomains: string[] = [];
  await Promise.all(
    remoteNames.map(async (sub) => {
      const fqdn = `${sub}.${domain}`;
      const ips = await safeDns(() => dns.resolve4(fqdn), [] as string[]);
      if (ips.length > 0) exposedSubdomains.push(`${fqdn} (${ips[0]})`);
    })
  );

  if (exposedSubdomains.length > 0) {
    checks.push({
      id: "net-remote-dns",
      pillar: "net",
      label: "Public Remote-Access Hostnames",
      status: "warn",
      summary: `Public DNS entries exist for ${exposedSubdomains.length} remote-access hostname(s).`,
      recommendation:
        "Confirm any exposed VPN, RDP, or remote portal enforces MFA, is patched, and isn't a forgotten legacy service.",
      technicalDetail: exposedSubdomains.join(", "),
    });
  } else {
    checks.push({
      id: "net-remote-dns",
      pillar: "net",
      label: "Public Remote-Access Hostnames",
      status: "pass",
      summary: "No obvious legacy remote-access hostnames (vpn/rdp/ftp) exposed in public DNS.",
    });
  }

  // --- WEBSITE & TLS HYGIENE (proc0/sys) ---
  // Check whether apex or www resolves for web checks
  const wwwIpv4 = await safeDns(() => dns.resolve4(`www.${domain}`), [] as string[]);
  const wwwHasPrivate = wwwIpv4.some((ip) => isPrivateOrReservedIp(ip));
  const webHost =
    ipv4.length > 0 || ipv6.length > 0
      ? domain
      : !wwwHasPrivate && wwwIpv4.length > 0
      ? `www.${domain}`
      : null;

  if (!webHost) {
    checks.push({
      id: "sys-web-dns",
      pillar: "sys",
      label: "Website Reachability",
      status: "info",
      summary: `No public web A/AAAA record found for ${domain} or www.${domain}.`,
    });
  } else {
    // TLS Certificate & Protocol
    const tlsInfo = await inspectTls(webHost);
    if (!tlsInfo.reachable) {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Certificate",
        status: "fail",
        summary: `Could not complete HTTPS/TLS handshake on ${webHost}:443.`,
        recommendation:
          "Verify your website has a valid SSL certificate installed and port 443 is reachable.",
        technicalDetail: tlsInfo.authError,
      });
    } else if (!tlsInfo.authorized || (tlsInfo.daysRemaining ?? 0) < 0) {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Certificate",
        status: "fail",
        summary: `SSL certificate validation failed (${tlsInfo.authError || "untrusted or expired"}).`,
        recommendation:
          "Renew or reissue the SSL certificate immediately so browsers stop warning visitors.",
        technicalDetail: `Issuer: ${tlsInfo.issuer} · Valid to: ${tlsInfo.validTo ?? "unknown"}`,
      });
    } else if ((tlsInfo.daysRemaining ?? 999) < 21) {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Certificate",
        status: "warn",
        summary: `SSL certificate is valid now, but expires in ${tlsInfo.daysRemaining} days.`,
        recommendation: "Confirm automated certificate renewal is working before it expires.",
        technicalDetail: `Issuer: ${tlsInfo.issuer} · Protocol: ${tlsInfo.protocol ?? "TLS"}`,
      });
    } else {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Certificate",
        status: "pass",
        summary: `Valid SSL certificate (${tlsInfo.daysRemaining} days remaining) using ${tlsInfo.protocol ?? "TLS"}.`,
        technicalDetail: `Issuer: ${tlsInfo.issuer} · Subject: ${tlsInfo.subject}`,
      });
    }

    // HTTP -> HTTPS redirect check
    const httpRes = await safeFetchHeadOrGet(`http://${webHost}/`, "HEAD");
    if (!httpRes) {
      checks.push({
        id: "sys-https-redirect",
        pillar: "sys",
        label: "HTTP → HTTPS Redirect",
        status: "info",
        summary: "Plain HTTP port 80 did not respond (HTTPS-only or blocked).",
      });
    } else if (
      httpRes.status >= 300 &&
      httpRes.status < 400 &&
      httpRes.headers.get("location")?.toLowerCase().startsWith("https://")
    ) {
      checks.push({
        id: "sys-https-redirect",
        pillar: "sys",
        label: "HTTP → HTTPS Redirect",
        status: "pass",
        summary: `Plain HTTP cleanly redirects visitors to HTTPS (${httpRes.status}).`,
      });
    } else {
      checks.push({
        id: "sys-https-redirect",
        pillar: "sys",
        label: "HTTP → HTTPS Redirect",
        status: "warn",
        summary: `Visiting http://${webHost} returned status ${httpRes.status} instead of redirecting directly to HTTPS.`,
        recommendation: "Enforce a 301/308 redirect from HTTP to HTTPS at your host or CDN.",
      });
    }

    // Security headers on HTTPS (follow same-domain/www redirect up to 2 hops safely)
    let targetUrl = `https://${webHost}/`;
    let httpsRes: Response | null = null;
    for (let hop = 0; hop < 3; hop++) {
      const res = await safeFetchHeadOrGet(targetUrl, "GET");
      if (!res) break;
      httpsRes = res;
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        try {
          const nextUrl = new URL(loc, targetUrl);
          const nextHost = nextUrl.hostname.toLowerCase();
          if (
            nextUrl.protocol === "https:" &&
            (nextHost === domain || nextHost === `www.${domain}`)
          ) {
            targetUrl = nextUrl.toString();
            continue;
          }
        } catch {
          break;
        }
      }
      break;
    }

    if (!httpsRes) {
      checks.push({
        id: "sys-headers",
        pillar: "sys",
        label: "Website Security Headers",
        status: "warn",
        summary: "Could not fetch HTTPS page headers within timeout.",
      });
    } else {
      const hsts = httpsRes.headers.get("strict-transport-security");
      const csp = httpsRes.headers.get("content-security-policy");
      const xfo = httpsRes.headers.get("x-frame-options");
      const xcto = httpsRes.headers.get("x-content-type-options");
      const refPolicy = httpsRes.headers.get("referrer-policy");
      const poweredBy = httpsRes.headers.get("x-powered-by");

      const present: string[] = [];
      const missing: string[] = [];

      if (hsts) present.push("HSTS");
      else missing.push("Strict-Transport-Security");

      if (xcto?.toLowerCase() === "nosniff") present.push("X-Content-Type-Options");
      else missing.push("X-Content-Type-Options");

      if (xfo || csp?.toLowerCase().includes("frame-ancestors")) {
        present.push("Clickjacking protection");
      } else {
        missing.push("X-Frame-Options / CSP frame-ancestors");
      }

      if (refPolicy) present.push("Referrer-Policy");
      else missing.push("Referrer-Policy");

      if (csp) present.push("Content-Security-Policy");

      if (missing.length === 0) {
        checks.push({
          id: "sys-headers",
          pillar: "sys",
          label: "Website Security Headers",
          status: "pass",
          summary: `Core browser security headers are active (${present.join(", ")}).`,
        });
      } else if (present.length >= 2) {
        checks.push({
          id: "sys-headers",
          pillar: "sys",
          label: "Website Security Headers",
          status: "warn",
          summary: `Partial security headers (${present.join(", ")}). Missing: ${missing.join(", ")}.`,
          recommendation:
            "Add the missing security response headers in your web server, CDN, or Next.js config.",
        });
      } else {
        checks.push({
          id: "sys-headers",
          pillar: "sys",
          label: "Website Security Headers",
          status: "warn",
          summary: `Missing common security headers (${missing.join(", ")}).`,
          recommendation:
            "Enable HSTS, nosniff, and clickjacking headers to harden browser security.",
        });
      }

      if (poweredBy) {
        checks.push({
          id: "sys-fingerprint",
          pillar: "sys",
          label: "Server Version Disclosure",
          status: "info",
          summary: `Response header advertises "X-Powered-By: ${poweredBy}".`,
          recommendation: "Hide X-Powered-By so automated scanners can't fingerprint your exact backend stack.",
        });
      }
    }
  }

  // Score calculation (weighted: pass=1, warn=0.45, fail=0; info excluded from denominator)
  const counts = { pass: 0, warn: 0, fail: 0, info: 0 };
  let earned = 0;
  let possible = 0;

  for (const item of checks) {
    counts[item.status] += 1;
    if (item.status === "pass") {
      earned += 1;
      possible += 1;
    } else if (item.status === "warn") {
      earned += 0.45;
      possible += 1;
    } else if (item.status === "fail") {
      possible += 1;
    }
  }

  const score = possible === 0 ? 100 : Math.round((earned / possible) * 100);

  return {
    domain,
    checkedAt: new Date().toISOString(),
    score,
    counts,
    mailProvider,
    nameservers: nsRecords,
    ipv4,
    ipv6,
    checks,
  };
}
