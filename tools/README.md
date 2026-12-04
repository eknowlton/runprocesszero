# Process Zero (`proc0`) — Business Self-Check Tools

This directory holds the standalone, read-only local diagnostic tool designed for business owners and local technicians.

## `proc0_audit.py`

A zero-dependency Python 3 script (works on Windows, macOS, and Linux) that checks:

1. **Email Security (`proc0/sec`):** MX provider detection, SPF syntax & strictness, DMARC policy (`p=none` vs `quarantine`/`reject`), common DKIM selectors, and MTA-STS.
2. **Website & SSL (`proc0/sys`):** TLS certificate validity, expiration days remaining, TLS protocol version, HTTP → HTTPS redirect, browser security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options` / `CSP`, `Referrer-Policy`), and `X-Powered-By` header leaks.
3. **DNS & Perimeter (`proc0/net`):** Authoritative nameserver redundancy, CAA certificate authority locks, and passive DNS hints for exposed remote-access hostnames (`vpn.`, `remote.`, `rdp.`, `citrix.`, `ftp.`).
4. **Local Office Network & Workstation (`--lan`):**
   - Detects your office router / default gateway and checks whether legacy insecure ports (`21` FTP, `23` Telnet, `80`/`8080` unencrypted admin, `445` SMB, `3389` RDP) are exposed on the LAN.
   - Checks local workstation listening ports (`21`, `23`, `445`, `3389`, `5900`).
   - Measures system DNS lookup speed.
   - Performs a read-only check of the host OS firewall (`ufw`, `firewalld`, macOS Application Firewall, or Windows Defender Firewall) and system disk usage.

> **Safe & Read-Only:** Never modifies any settings, never sends telemetry anywhere, and only checks the local gateway/host when `--lan` is explicitly passed on networks you own or have permission to inspect.

### Usage

```bash
# Check email, website, DNS, AND your local office network:
python3 tools/proc0_audit.py --domain yourcompany.com --lan

# Check local office network & workstation only:
python3 tools/proc0_audit.py --lan

# Export a Markdown or JSON summary to review or share:
python3 tools/proc0_audit.py --domain yourcompany.com --lan --markdown office-report.md --json office-report.json
```

### Web Version
The public domain, email, and website inspection engine also runs interactively in the Next.js site at `/checkup` (powered by `/api/checkup`) and offers `proc0_audit.py` for direct download at `/tools/proc0_audit.py`.
