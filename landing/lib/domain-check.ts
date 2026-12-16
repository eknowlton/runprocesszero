export type CheckStatus = "pass" | "warn" | "fail" | "info";

export interface DomainCheckItem {
  id: "spf" | "dmarc" | "email" | "https" | "dns";
  label: string;
  pillar: "proc0/sec" | "proc0/sys";
  status: CheckStatus;
  headline: string;
  plainEnglish: string;
  complianceImpact: string;
  evidence: string;
}

export interface DomainTrustReport {
  domain: string;
  checkedAt: string;
  score: number;
  readinessLabel: "Strong Baseline" | "Needs Quick Fixes" | "High Spoofing / Audit Risk";
  summary: string;
  checks: DomainCheckItem[];
}

interface DnsAnswer {
  name?: string;
  type?: number;
  TTL?: number;
  data?: string;
}

interface DohResponse {
  Status?: number;
  Answer?: DnsAnswer[];
}

const DISALLOWED_TLDS = new Set([
  "local",
  "internal",
  "localhost",
  "lan",
  "home",
  "arpa",
  "invalid",
  "test",
  "example",
]);

const HOSTNAME_RE =
  /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeDomainInput(raw: string): string | null {
  let value = raw.trim().toLowerCase();
  if (!value) return null;

  // If a user enters an email address like alex@company.com, use the domain part.
  if (value.includes("@") && !value.includes("://")) {
    const parts = value.split("@");
    value = parts[parts.length - 1] ?? "";
  }

  value = value.replace(/^https?:\/\//, "");
  value = value.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
  value = value.split(":")[0] ?? "";
  value = value.replace(/\.+$/, "");

  if (value.startsWith("www.")) {
    value = value.slice(4);
  }

  if (!HOSTNAME_RE.test(value)) {
    return null;
  }

  const tld = value.split(".").pop() ?? "";
  if (DISALLOWED_TLDS.has(tld)) {
    return null;
  }

  return value;
}

function unquoteTxtRecord(data: string): string {
  // DoH TXT values often arrive as `"part1" "part2"`.
  const trimmed = data.trim();
  if (!trimmed.includes('"')) return trimmed;
  return trimmed.replace(/"\s*"/g, "").replace(/^"|"$/g, "");
}

async function queryDoh(
  name: string,
  type: "TXT" | "MX" | "NS"
): Promise<string[]> {
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
  ];

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as DohResponse;
      if (!Array.isArray(json.Answer)) return [];
      const expectedType = type === "TXT" ? 16 : type === "MX" ? 15 : 2;
      return json.Answer.filter(
        (ans) => typeof ans.data === "string" && (ans.type === undefined || ans.type === expectedType)
      ).map((ans) => (type === "TXT" ? unquoteTxtRecord(ans.data!) : ans.data!.trim()));
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`DNS lookup failed for ${name} (${type})`);
}

function analyzeSpf(txtRecords: string[]): DomainCheckItem {
  const spfRecords = txtRecords.filter((r) => /^v=spf1(\s|$)/i.test(r));

  if (spfRecords.length === 0) {
    return {
      id: "spf",
      label: "SPF Email Authorization",
      pillar: "proc0/sec",
      status: "fail",
      headline: "No SPF record found",
      plainEnglish:
        "Your domain does not publish a list of approved mail servers. Anyone on the internet can try sending email pretending to be your company.",
      complianceImpact:
        "Common third-party compliance flag (invoice spoofing & business email compromise risk).",
      evidence: "No TXT record starting with v=spf1",
    };
  }

  if (spfRecords.length > 1) {
    return {
      id: "spf",
      label: "SPF Email Authorization",
      pillar: "proc0/sec",
      status: "warn",
      headline: "Multiple SPF records conflict",
      plainEnglish:
        "More than one SPF record is published. Mail servers treat multiple SPF records as a configuration error, which causes legitimate emails to land in spam.",
      complianceImpact: "Automated security and compliance scans often flag broken SPF syntax.",
      evidence: spfRecords.join(" | "),
    };
  }

  const spf = spfRecords[0];
  if (/\+all\b|\?all\b/i.test(spf) || !/[-~?]all\b/i.test(spf)) {
    return {
      id: "spf",
      label: "SPF Email Authorization",
      pillar: "proc0/sec",
      status: "warn",
      headline: "SPF policy is overly permissive",
      plainEnglish:
        "An SPF record exists, but its ending rule (+all, ?all, or missing -all/~all) does not clearly tell receiving mail servers to reject unauthorized senders.",
      complianceImpact: "Third-party compliance reviews look for strict ~all or -all enforcement.",
      evidence: spf,
    };
  }

  const strictMode = /-all\b/i.test(spf) ? "Hard fail (-all)" : "Soft fail (~all)";
  return {
    id: "spf",
    label: "SPF Email Authorization",
    pillar: "proc0/sec",
    status: "pass",
    headline: `SPF active (${strictMode})`,
    plainEnglish:
      "Receiving mail servers can verify which mail systems are allowed to send on behalf of your domain.",
    complianceImpact: "Meets standard email sender authorization checks.",
    evidence: spf,
  };
}

function analyzeDmarc(dmarcRecords: string[]): DomainCheckItem {
  const records = dmarcRecords.filter((r) => /^v=DMARC1\b/i.test(r));

  if (records.length === 0) {
    return {
      id: "dmarc",
      label: "DMARC Spoofing Protection",
      pillar: "proc0/sec",
      status: "fail",
      headline: "No DMARC policy published",
      plainEnglish:
        "There is no DMARC rule telling Gmail, Outlook, or your vendors what to do if someone impersonates your domain.",
      complianceImpact:
        "Increasingly required by third-party compliance standards and vendor security reviews.",
      evidence: "No TXT record found at _dmarc subdomain",
    };
  }

  const dmarc = records[0];
  const policyMatch = dmarc.match(/\bp=(none|quarantine|reject)\b/i);
  const policy = policyMatch?.[1]?.toLowerCase() ?? "missing";

  if (policy === "reject" || policy === "quarantine") {
    return {
      id: "dmarc",
      label: "DMARC Spoofing Protection",
      pillar: "proc0/sec",
      status: "pass",
      headline: `DMARC enforced (p=${policy})`,
      plainEnglish:
        policy === "reject"
          ? "Unauthorized lookalike emails claiming to be your domain are blocked before reaching inboxes."
          : "Suspicious emails failing verification are sent to spam/quarantine instead of normal inboxes.",
      complianceImpact: "Passes automated DMARC compliance checks.",
      evidence: dmarc,
    };
  }

  return {
    id: "dmarc",
    label: "DMARC Spoofing Protection",
    pillar: "proc0/sec",
    status: "warn",
    headline: `DMARC is monitor-only (p=${policy})`,
    plainEnglish:
      "DMARC is present, but set to monitor-only (p=none). Fake emails using your domain are still delivered normally until moved to quarantine or reject.",
    complianceImpact:
      "Many third-party compliance frameworks ask for p=quarantine or p=reject enforcement.",
    evidence: dmarc,
  };
}

function detectMailProvider(mxRecords: string[]): DomainCheckItem {
  if (mxRecords.length === 0) {
    return {
      id: "email",
      label: "Business Email Routing (MX)",
      pillar: "proc0/sec",
      status: "info",
      headline: "No MX mail records found",
      plainEnglish:
        "This domain does not currently advertise mail servers. If you use a different domain for staff email, test that domain too.",
      complianceImpact: "Check the domain your team actually logs into for email.",
      evidence: "No MX records returned",
    };
  }

  const joined = mxRecords.join(" ").toLowerCase();
  let provider = "Custom / Third-Party Mail Host";
  if (joined.includes("outlook.com") || joined.includes("protection.outlook")) {
    provider = "Microsoft 365";
  } else if (joined.includes("google.com") || joined.includes("googlemail.com")) {
    provider = "Google Workspace";
  } else if (joined.includes("pphosted.com") || joined.includes("mimecast") || joined.includes("barracuda")) {
    provider = "Filtered Enterprise Gateway (Proofpoint/Mimecast/Barracuda)";
  } else if (joined.includes("secureserver.net")) {
    provider = "GoDaddy Legacy Workspace / Secureserver";
  } else if (joined.includes("zoho")) {
    provider = "Zoho Mail";
  }

  return {
    id: "email",
    label: "Business Email Routing (MX)",
    pillar: "proc0/sec",
    status: "info",
    headline: `Mail handled by ${provider}`,
    plainEnglish:
      provider === "Microsoft 365" || provider === "Google Workspace"
        ? `Your domain routes email through ${provider}. Next step in an Init Checkup is verifying MFA on every account and automated cloud backups.`
        : `Email routes via ${provider}. During an Init Checkup we verify MFA coverage, legacy protocol lockouts, and mailbox backups.`,
    complianceImpact:
      "Compliance reviews verify MFA and immutable backups specifically on your primary mail platform.",
    evidence: mxRecords.slice(0, 3).join(" | "),
  };
}

function detectDnsProvider(nsRecords: string[]): DomainCheckItem {
  if (nsRecords.length === 0) {
    return {
      id: "dns",
      label: "DNS & Registrar Hygiene",
      pillar: "proc0/sys",
      status: "warn",
      headline: "Could not read nameservers",
      plainEnglish:
        "Nameserver records were unavailable. Confirm who holds your registrar login so you are never locked out of your own domain.",
      complianceImpact: "Domain hijacking risk if registrar access is orphaned.",
      evidence: "No NS records returned",
    };
  }

  const joined = nsRecords.join(" ").toLowerCase();
  let host = "Custom / Regional DNS";
  if (joined.includes("cloudflare.com")) host = "Cloudflare";
  else if (joined.includes("domaincontrol.com")) host = "GoDaddy";
  else if (joined.includes("awsdns")) host = "Amazon Route 53";
  else if (joined.includes("squarespace") || joined.includes("googledomains"))
    host = "Squarespace / Google Domains";
  else if (joined.includes("registrar-servers.com")) host = "Namecheap";
  else if (joined.includes("worldnic.com")) host = "Network Solutions";
  else if (joined.includes("wixdns.net")) host = "Wix";
  else if (joined.includes("bluehost.com") || joined.includes("hostgator.com"))
    host = "Shared Web Host DNS";

  const redundant = nsRecords.length >= 2;
  return {
    id: "dns",
    label: "DNS & Registrar Hygiene",
    pillar: "proc0/sys",
    status: redundant ? "pass" : "warn",
    headline: `DNS hosted at ${host}`,
    plainEnglish: redundant
      ? `Your DNS runs on ${nsRecords.length} redundant nameservers at ${host}. Make sure the account login and 2FA belong to your business—not an old freelancer.`
      : `Only ${nsRecords.length} nameserver found at ${host}. Redundant nameservers prevent outage if one DNS node drops.`,
    complianceImpact:
      "Owning your registrar & DNS prevents website/email lockouts and unauthorized DNS edits.",
    evidence: nsRecords.slice(0, 4).join(" | "),
  };
}

async function analyzeHttps(domain: string): Promise<DomainCheckItem> {
  const httpsUrl = `https://${domain}/`;
  const httpUrl = `http://${domain}/`;

  let httpsStatus: number | null = null;
  let finalUrl = httpsUrl;
  let hstsHeader = "";
  let httpsError = "";

  try {
    let res = await fetch(httpsUrl, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(httpsUrl, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(4500),
      });
    }
    httpsStatus = res.status;
    finalUrl = res.url || httpsUrl;
    hstsHeader = res.headers.get("strict-transport-security") ?? "";
  } catch (err) {
    httpsError = err instanceof Error ? err.message : "TLS connection failed";
  }

  let httpRedirectsToHttps = false;
  try {
    const httpRes = await fetch(httpUrl, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(3500),
    });
    const loc = httpRes.headers.get("location") ?? "";
    if (httpRes.status >= 300 && httpRes.status < 400 && loc.toLowerCase().startsWith("https://")) {
      httpRedirectsToHttps = true;
    }
  } catch {
    // Plain HTTP may simply be closed, which is fine if HTTPS works.
  }

  if (httpsStatus === null) {
    return {
      id: "https",
      label: "Website SSL / HTTPS",
      pillar: "proc0/sys",
      status: "fail",
      headline: "HTTPS unreachable or SSL invalid",
      plainEnglish:
        "Visitors trying to load your website over HTTPS may see a security warning or connection failure.",
      complianceImpact:
        "External vulnerability scans used in compliance audits routinely flag expired or broken SSL.",
      evidence: httpsError || "HTTPS request timed out or failed TLS handshake",
    };
  }

  if (httpsStatus >= 500) {
    return {
      id: "https",
      label: "Website SSL / HTTPS",
      pillar: "proc0/sys",
      status: "warn",
      headline: `SSL valid, but site returned HTTP ${httpsStatus}`,
      plainEnglish:
        "Your SSL certificate connected, though the web server returned an error page. Worth checking uptime and hosting health.",
      complianceImpact: "Broken or unmaintained web stacks increase exposure risk.",
      evidence: `GET ${finalUrl} → HTTP ${httpsStatus}`,
    };
  }

  const hasHsts = Boolean(hstsHeader);
  if (!httpRedirectsToHttps && !hasHsts) {
    return {
      id: "https",
      label: "Website SSL / HTTPS",
      pillar: "proc0/sys",
      status: "warn",
      headline: `HTTPS works (HTTP ${httpsStatus}), missing HSTS/redirect check`,
      plainEnglish:
        "Your website supports HTTPS, though plain HTTP requests may not automatically force visitors onto the encrypted version.",
      complianceImpact: "Adding automatic HTTPS redirect + HSTS is a 5-minute hardening win.",
      evidence: `HTTPS ${httpsStatus} · HSTS: ${hasHsts ? hstsHeader : "not set"}`,
    };
  }

  return {
    id: "https",
    label: "Website SSL / HTTPS",
    pillar: "proc0/sys",
    status: "pass",
    headline: `Valid HTTPS (HTTP ${httpsStatus})${hasHsts ? " + HSTS" : ""}`,
    plainEnglish:
      "Your website loads cleanly over an encrypted connection with no browser security warnings.",
    complianceImpact: "Passes external SSL/TLS hygiene scans.",
    evidence: `Final URL: ${finalUrl} · HTTP→HTTPS: ${httpRedirectsToHttps ? "yes" : "n/a"} · HSTS: ${hasHsts ? "enabled" : "not set"}`,
  };
}

export async function runDomainTrustCheck(rawDomain: string): Promise<DomainTrustReport> {
  const domain = normalizeDomainInput(rawDomain);
  if (!domain) {
    throw new Error("Please enter a valid business domain (for example, yourcompany.com).");
  }

  const [rootTxt, dmarcTxt, mxRecords, nsRecords, httpsCheck] = await Promise.all([
    queryDoh(domain, "TXT"),
    queryDoh(`_dmarc.${domain}`, "TXT"),
    queryDoh(domain, "MX"),
    queryDoh(domain, "NS"),
    analyzeHttps(domain),
  ]);

  const spfCheck = analyzeSpf(rootTxt);
  const dmarcCheck = analyzeDmarc(dmarcTxt);
  const emailCheck = detectMailProvider(mxRecords);
  const dnsCheck = detectDnsProvider(nsRecords);

  const checks: DomainCheckItem[] = [spfCheck, dmarcCheck, emailCheck, httpsCheck, dnsCheck];

  // Deterministic score out of 100 based on the 4 scored controls (SPF 30, DMARC 30, HTTPS 25, DNS 15).
  const weights: Record<DomainCheckItem["id"], number> = {
    spf: 30,
    dmarc: 30,
    https: 25,
    dns: 15,
    email: 0,
  };

  let score = 0;
  for (const check of checks) {
    const w = weights[check.id];
    if (check.status === "pass") score += w;
    else if (check.status === "warn") score += Math.round(w * 0.5);
  }

  let readinessLabel: DomainTrustReport["readinessLabel"] = "High Spoofing / Audit Risk";
  let summary =
    "One or more public email/web controls are missing. Fixing these usually takes under an hour and removes common compliance red flags.";

  if (score >= 85) {
    readinessLabel = "Strong Baseline";
    summary =
      "Your public DNS, email authentication, and website encryption look solid. An Init Checkup verifies the internal layer (MFA, EDR, and backups).";
  } else if (score >= 55) {
    readinessLabel = "Needs Quick Fixes";
    summary =
      "Core pieces are in place, with a few quick gaps that automated security scans or phishing filters commonly flag.";
  }

  return {
    domain,
    checkedAt: new Date().toISOString(),
    score,
    readinessLabel,
    summary,
    checks,
  };
}
