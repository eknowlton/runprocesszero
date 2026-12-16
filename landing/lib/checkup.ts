import { SITE_URL } from "@/lib/site-config";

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

export interface MxRecord {
  priority: number;
  exchange: string;
}

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohResponse {
  Answer?: DohAnswer[];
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

function isValidIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

function isIpLiteral(host: string): boolean {
  if (isValidIpv4(host)) return true;
  if (host.includes(":")) return true;
  return false;
}

export function normalizeDomain(rawInput: string): string | null {
  let trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return null;

  if (trimmed.includes("@") && !trimmed.includes("://")) {
    trimmed = trimmed.split("@").pop() ?? "";
  }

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
    host = host.slice(4);
  }

  if (isIpLiteral(host)) return null;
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
  if (isValidIpv4(ip)) {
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

  if (ip.includes(":")) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice(7);
      if (isValidIpv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (
      lower.startsWith("fe8") ||
      lower.startsWith("fe9") ||
      lower.startsWith("fea") ||
      lower.startsWith("feb")
    ) {
      return true;
    }
    if (lower.startsWith("ff")) return true;
    return false;
  }

  return true;
}

const DNS_TYPE_CODES: Record<string, number> = {
  A: 1,
  NS: 2,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  AAAA: 28,
  CAA: 257,
};

function unquoteTxt(data: string): string {
  const trimmed = data.trim();
  if (!trimmed.includes('"')) return trimmed;
  return trimmed.replace(/"\s*"/g, "").replace(/^"|"$/g, "");
}

export async function queryDohRecords(
  name: string,
  type: "A" | "AAAA" | "NS" | "MX" | "TXT" | "CNAME" | "CAA"
): Promise<string[]> {
  const expectedCode = DNS_TYPE_CODES[type];
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as DohResponse;
      if (!Array.isArray(json.Answer)) return [];
      return json.Answer.filter(
        (ans) =>
          typeof ans.data === "string" &&
          (ans.type === undefined || ans.type === expectedCode)
      ).map((ans) =>
        type === "TXT" ? unquoteTxt(ans.data!) : ans.data!.trim().replace(/\.$/, "")
      );
    } catch {
      continue;
    }
  }

  return [];
}

export function parseMxRecords(raw: string[]): MxRecord[] {
  return raw
    .map((entry) => {
      const parts = entry.trim().split(/\s+/);
      if (parts.length >= 2 && /^\d+$/.test(parts[0] ?? "")) {
        return {
          priority: Number(parts[0]),
          exchange: (parts[1] ?? "").replace(/\.$/, ""),
        };
      }
      return { priority: 10, exchange: entry.trim().replace(/\.$/, "") };
    })
    .filter((m) => Boolean(m.exchange))
    .sort((a, b) => a.priority - b.priority);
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

export async function safeFetchHeadOrGet(
  url: string,
  method: "HEAD" | "GET" = "GET"
): Promise<{ response: Response | null; error?: string }> {
  try {
    const response = await fetch(url, {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": `proc0-init-checkup/1.0 (+${SITE_URL})`,
      },
    });
    return { response };
  } catch (err) {
    return {
      response: null,
      error: err instanceof Error ? err.message : "Request failed",
    };
  }
}

export async function fetchHttpsFollowingLocalRedirects(
  webHost: string,
  apexDomain: string
): Promise<{ response: Response | null; error?: string }> {
  let targetUrl = `https://${webHost}/`;
  let lastError: string | undefined;

  for (let hop = 0; hop < 3; hop++) {
    const { response, error } = await safeFetchHeadOrGet(targetUrl, "GET");
    if (!response) {
      lastError = error;
      break;
    }
    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get("location");
      if (!loc) return { response };
      try {
        const nextUrl = new URL(loc, targetUrl);
        const nextHost = nextUrl.hostname.toLowerCase();
        if (
          nextUrl.protocol === "https:" &&
          (nextHost === apexDomain || nextHost === `www.${apexDomain}`)
        ) {
          targetUrl = nextUrl.toString();
          continue;
        }
      } catch {
        return { response };
      }
    }
    return { response };
  }

  return { response: null, error: lastError };
}

export async function runDomainCheckup(domain: string): Promise<CheckupReport> {
  const checks: CheckItem[] = [];

  const [ipv4, ipv6, nsRecords, mxRaw, txtRecords, caaRecords] =
    await Promise.all([
      queryDohRecords(domain, "A"),
      queryDohRecords(domain, "AAAA"),
      queryDohRecords(domain, "NS"),
      queryDohRecords(domain, "MX"),
      queryDohRecords(domain, "TXT"),
      queryDohRecords(domain, "CAA"),
    ]);

  const allIps = [...ipv4, ...ipv6];
  if (allIps.some((ip) => isPrivateOrReservedIp(ip))) {
    throw new Error(
      "This domain resolves to a private or reserved network address and cannot be scanned."
    );
  }

  const mxRecords = parseMxRecords(mxRaw);
  const mxHosts = mxRecords.map((m) => m.exchange);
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

  const spfRecords = txtRecords.filter((t) =>
    t.toLowerCase().startsWith("v=spf1")
  );

  if (spfRecords.length === 0) {
    checks.push({
      id: "email-spf",
      pillar: "sec",
      label: "SPF Sender Policy",
      status: "fail",
      summary:
        "No SPF record found. Anyone on the internet can try sending email pretending to be your domain.",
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
        summary:
          "SPF record ends with +all, which allows any server worldwide to send as your domain.",
        recommendation: "Replace +all with -all (hard fail) or ~all (soft fail).",
        technicalDetail: spf,
      });
    } else if (lowerSpf.includes("?all") || (!lowerSpf.includes("-all") && !lowerSpf.includes("~all"))) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "warn",
        summary: "SPF record lacks a firm ~all or -all policy at the end.",
        recommendation: "Tighten the ending qualifier to ~all or -all.",
        technicalDetail: spf,
      });
    } else if (includeCount > 8) {
      checks.push({
        id: "email-spf",
        pillar: "sec",
        label: "SPF Sender Policy",
        status: "warn",
        summary: `SPF is present, but ${includeCount} include mechanisms risk hitting the 10-DNS-lookup limit.`,
        recommendation:
          "Audit and flatten unused third-party mail senders in your SPF record.",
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

  const dmarcTxts = await queryDohRecords(`_dmarc.${domain}`, "TXT");
  const dmarcRecords = dmarcTxts.filter((t) =>
    t.toLowerCase().startsWith("v=dmarc1")
  );

  if (dmarcRecords.length === 0) {
    checks.push({
      id: "email-dmarc",
      pillar: "sec",
      label: "DMARC Enforcement",
      status: "fail",
      summary:
        "No DMARC record found. Third-party compliance standards and major mail providers now expect DMARC.",
      recommendation:
        "Add a _dmarc TXT record starting with p=none and a rua= address to monitor mail, then move to p=quarantine or p=reject.",
    });
  } else {
    const dmarc = dmarcRecords[0] ?? "";
    const lowerDmarc = dmarc.toLowerCase();
    const policy = lowerDmarc.match(/\bp=(none|quarantine|reject)\b/)?.[1] ?? "unknown";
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
        queryDohRecords(host, "TXT"),
        queryDohRecords(host, "CNAME"),
      ]);
      if (cnames.length > 0 || txts.some((t) => t.toLowerCase().includes("p="))) {
        dkimHits.push(sel);
      }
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

  const mtaStsTxts = await queryDohRecords(`_mta-sts.${domain}`, "TXT");
  const hasMtaSts = mtaStsTxts.some((t) => t.toLowerCase().includes("v=stsv1"));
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
      summary:
        "Only 1 nameserver responded—single point of failure for email and web.",
      recommendation:
        "Use a redundant DNS provider (e.g., Cloudflare or registrar secondary NS).",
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
      summary:
        "CAA record restricts which Certificate Authorities can issue SSL certs for your domain.",
      technicalDetail: caaRecords.join(", "),
    });
  } else {
    checks.push({
      id: "net-caa",
      pillar: "net",
      label: "SSL Issuance Lock (CAA)",
      status: "info",
      summary:
        "No CAA record set. Any public Certificate Authority could issue a cert if domain validation were tricked.",
      recommendation:
        "Add a CAA record authorizing only your SSL issuer (e.g., Let's Encrypt or DigiCert).",
    });
  }

  const remoteNames = ["vpn", "remote", "rdp", "citrix", "ftp"];
  const exposedSubdomains: string[] = [];
  await Promise.all(
    remoteNames.map(async (sub) => {
      const fqdn = `${sub}.${domain}`;
      const ips = await queryDohRecords(fqdn, "A");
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
      summary:
        "No obvious legacy remote-access hostnames (vpn/rdp/ftp) exposed in public DNS.",
    });
  }

  // --- WEBSITE & TLS HYGIENE (proc0/sys) ---
  const wwwIpv4 = await queryDohRecords(`www.${domain}`, "A");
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
    const [{ response: httpRes }, httpsResult] = await Promise.all([
      safeFetchHeadOrGet(`http://${webHost}/`, "HEAD"),
      fetchHttpsFollowingLocalRedirects(webHost, domain),
    ]);

    const httpsRes = httpsResult.response;
    if (!httpsRes) {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Trust",
        status: "fail",
        summary: `Could not complete a trusted HTTPS request to ${webHost}.`,
        recommendation:
          "Verify your website has a valid, non-expired SSL certificate installed and port 443 is reachable.",
        technicalDetail: httpsResult.error,
      });
    } else {
      checks.push({
        id: "sys-tls",
        pillar: "sys",
        label: "HTTPS / SSL Trust",
        status: "pass",
        summary: `Trusted HTTPS connection succeeded on ${webHost} (HTTP ${httpsRes.status}).`,
      });
    }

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
        recommendation:
          "Enforce a 301/308 redirect from HTTP to HTTPS at your host or CDN.",
      });
    }

    if (httpsRes) {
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
          recommendation:
            "Hide X-Powered-By so automated scanners can't fingerprint your exact backend stack.",
        });
      }
    }
  }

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
