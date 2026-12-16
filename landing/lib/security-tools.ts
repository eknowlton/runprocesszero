import {
  CheckStatus,
  detectMailProvider,
  fetchHttpsFollowingLocalRedirects,
  isPrivateOrReservedIp,
  parseMxRecords,
  queryDohRecords,
  safeFetchHeadOrGet,
} from "@/lib/checkup";

export interface ToolFinding {
  id: string;
  label: string;
  status: CheckStatus;
  summary: string;
  recommendation?: string;
  detail?: string;
}

export interface DomainVerifyReport {
  domain: string;
  checkedAt: string;
  registrar: string;
  registrationDate?: string;
  expirationDate?: string;
  daysUntilExpiry?: number;
  transferLocked: boolean;
  dnssecSigned: boolean;
  nameservers: string[];
  ipv4: string[];
  ipv6: string[];
  caaRecords: string[];
  findings: ToolFinding[];
}

export interface EmailVerifyReport {
  domain: string;
  checkedAt: string;
  mailProvider: string;
  spoofingRisk: "Low Risk" | "Moderate Risk" | "High Spoofing Risk";
  spfLookupEstimate: number;
  mxRecords: { priority: number; exchange: string }[];
  spfRecord?: string;
  dmarcRecord?: string;
  dkimSelectorsFound: string[];
  findings: ToolFinding[];
}

export interface WebVerifyReport {
  domain: string;
  webHost: string;
  checkedAt: string;
  headerGrade: "A" | "B" | "C" | "D" | "F";
  tlsProtocol?: string;
  certIssuer?: string;
  certValidTo?: string;
  certDaysRemaining?: number;
  headers: { name: string; present: boolean; value?: string }[];
  findings: ToolFinding[];
}

interface RdapResponse {
  status?: string[];
  events?: { eventAction?: string; eventDate?: string }[];
  entities?: {
    roles?: string[];
    vcardArray?: [string, unknown[][]];
  }[];
  secureDNS?: { delegationSigned?: boolean };
}

function extractRdapRegistrar(rdap: RdapResponse): string {
  const registrarEntity = rdap.entities?.find((e) =>
    e.roles?.some((r) => r.toLowerCase() === "registrar")
  );
  const props = registrarEntity?.vcardArray?.[1];
  if (Array.isArray(props)) {
    const fnProp = props.find(
      (item) =>
        Array.isArray(item) && item[0] === "fn" && typeof item[3] === "string"
    );
    if (fnProp && typeof fnProp[3] === "string") {
      return fnProp[3];
    }
  }
  return "Not disclosed via RDAP";
}

export async function verifyDomainOwnership(
  domain: string
): Promise<DomainVerifyReport> {
  const [ipv4, ipv6, nsRecords, caaRecords, rdapRes] = await Promise.all([
    queryDohRecords(domain, "A"),
    queryDohRecords(domain, "AAAA"),
    queryDohRecords(domain, "NS"),
    queryDohRecords(domain, "CAA"),
    fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: "application/rdap+json, application/json" },
    }).catch(() => null),
  ]);

  if ([...ipv4, ...ipv6].some((ip) => isPrivateOrReservedIp(ip))) {
    throw new Error(
      "This domain resolves to a private or reserved IP address and cannot be verified."
    );
  }

  let registrar = "Unavailable (RDAP lookup did not respond)";
  let registrationDate: string | undefined;
  let expirationDate: string | undefined;
  let daysUntilExpiry: number | undefined;
  let statuses: string[] = [];
  let dnssecSigned = false;

  if (rdapRes && rdapRes.ok) {
    try {
      const rdap = (await rdapRes.json()) as RdapResponse;
      registrar = extractRdapRegistrar(rdap);
      statuses = Array.isArray(rdap.status) ? rdap.status : [];
      dnssecSigned = Boolean(rdap.secureDNS?.delegationSigned);

      const regEv = rdap.events?.find((e) => e.eventAction === "registration");
      const expEv = rdap.events?.find((e) => e.eventAction === "expiration");
      registrationDate = regEv?.eventDate;
      expirationDate = expEv?.eventDate;
      if (expirationDate) {
        const ms = Date.parse(expirationDate);
        if (!Number.isNaN(ms)) {
          daysUntilExpiry = Math.floor((ms - Date.now()) / (1000 * 60 * 60 * 24));
        }
      }
    } catch {
      // keep fallback metadata
    }
  }

  const transferLocked = statuses.some((s) =>
    s.toLowerCase().replace(/\s+/g, "").includes("clienttransferprohibited")
  );

  const findings: ToolFinding[] = [];

  findings.push({
    id: "dom-registrar",
    label: "Registrar & Ownership Record",
    status: registrar.startsWith("Unavailable") ? "info" : "pass",
    summary: `Registrar: ${registrar}.`,
    detail: registrationDate
      ? `Registered: ${registrationDate.slice(0, 10)}`
      : undefined,
  });

  if (typeof daysUntilExpiry === "number") {
    findings.push({
      id: "dom-expiry",
      label: "Domain Expiration",
      status:
        daysUntilExpiry < 30 ? "fail" : daysUntilExpiry < 90 ? "warn" : "pass",
      summary:
        daysUntilExpiry < 0
          ? `Domain expired ${Math.abs(daysUntilExpiry)} days ago.`
          : `Domain expires in ${daysUntilExpiry} days (${expirationDate?.slice(0, 10)}).`,
      recommendation:
        daysUntilExpiry < 90
          ? "Confirm auto-renew is enabled with a current company card—not an old employee's personal card."
          : undefined,
    });
  } else {
    findings.push({
      id: "dom-expiry",
      label: "Domain Expiration",
      status: "info",
      summary: "Expiration date was not returned by the registry RDAP endpoint.",
      recommendation:
        "Log in to your registrar directly and confirm auto-renew is enabled under a company-owned email.",
    });
  }

  findings.push({
    id: "dom-lock",
    label: "Registrar Transfer Lock",
    status: statuses.length === 0 ? "info" : transferLocked ? "pass" : "warn",
    summary:
      statuses.length === 0
        ? "Could not verify EPP transfer lock status from RDAP."
        : transferLocked
          ? "Transfer lock (clientTransferProhibited) is active to block unauthorized domain transfers."
          : "Transfer lock status not detected—your domain could be easier to hijack if a login leaks.",
    recommendation:
      statuses.length > 0 && !transferLocked
        ? "Enable Registrar Lock / Transfer Lock in your domain registrar dashboard."
        : undefined,
    detail: statuses.length > 0 ? statuses.join(", ") : undefined,
  });

  findings.push({
    id: "dom-ns",
    label: "Nameserver Redundancy",
    status:
      nsRecords.length >= 2 ? "pass" : nsRecords.length === 1 ? "warn" : "fail",
    summary:
      nsRecords.length >= 2
        ? `${nsRecords.length} authoritative nameservers active.`
        : nsRecords.length === 1
          ? "Only 1 nameserver responded—single point of failure."
          : "No authoritative nameservers found.",
    detail: nsRecords.join(", ") || undefined,
  });

  findings.push({
    id: "dom-dnssec",
    label: "DNSSEC Signing",
    status: dnssecSigned ? "pass" : "info",
    summary: dnssecSigned
      ? "DNSSEC cryptographic signing is enabled."
      : "DNSSEC is not enabled (optional, protects DNS answers from cache poisoning).",
  });

  findings.push({
    id: "dom-caa",
    label: "SSL Certificate Lock (CAA)",
    status: caaRecords.length > 0 ? "pass" : "info",
    summary:
      caaRecords.length > 0
        ? `CAA restricts SSL issuance to: ${caaRecords.join(", ")}.`
        : "No CAA record set—any public Certificate Authority could issue SSL if tricked.",
    recommendation:
      caaRecords.length === 0
        ? "Add a CAA DNS record authorizing only your chosen SSL certificate issuer."
        : undefined,
  });

  const remoteSubs = ["vpn", "remote", "rdp", "citrix", "ftp", "mail"];
  const exposed: string[] = [];
  await Promise.all(
    remoteSubs.map(async (sub) => {
      const fqdn = `${sub}.${domain}`;
      const ips = await queryDohRecords(fqdn, "A");
      if (ips.length > 0) exposed.push(`${fqdn} (${ips[0]})`);
    })
  );

  findings.push({
    id: "dom-subdomains",
    label: "Public Remote-Access Subdomains",
    status: exposed.length > 0 ? "warn" : "pass",
    summary:
      exposed.length > 0
        ? `Found ${exposed.length} public remote-access DNS record(s).`
        : "No legacy remote-access hostnames (vpn, rdp, citrix, ftp) resolved publicly.",
    recommendation:
      exposed.length > 0
        ? "Verify every listed endpoint enforces MFA and isn't a forgotten server."
        : undefined,
    detail: exposed.join(", ") || undefined,
  });

  return {
    domain,
    checkedAt: new Date().toISOString(),
    registrar,
    registrationDate,
    expirationDate,
    daysUntilExpiry,
    transferLocked,
    dnssecSigned,
    nameservers: nsRecords,
    ipv4,
    ipv6,
    caaRecords,
    findings,
  };
}

export async function verifyEmailSecurity(
  domain: string,
  customSelector?: string
): Promise<EmailVerifyReport> {
  const [mxRaw, txtRaw, dmarcRaw, mtaStsRaw, bimiRaw] = await Promise.all([
    queryDohRecords(domain, "MX"),
    queryDohRecords(domain, "TXT"),
    queryDohRecords(`_dmarc.${domain}`, "TXT"),
    queryDohRecords(`_mta-sts.${domain}`, "TXT"),
    queryDohRecords(`default._bimi.${domain}`, "TXT"),
  ]);

  const mxRecords = parseMxRecords(mxRaw);
  const mailProvider = detectMailProvider(mxRecords.map((m) => m.exchange));

  const spfRecords = txtRaw.filter((t) => t.toLowerCase().startsWith("v=spf1"));
  const spfRecord = spfRecords[0];

  const dmarcRecords = dmarcRaw.filter((t) =>
    t.toLowerCase().startsWith("v=dmarc1")
  );
  const dmarcRecord = dmarcRecords[0];

  const selectors = [
    "selector1",
    "selector2",
    "google",
    "default",
    "k1",
    "s1",
    "s2",
    "dkim",
    "mail",
  ];
  const cleanCustom = customSelector?.trim().toLowerCase();
  if (
    cleanCustom &&
    /^[a-z0-9._-]{1,63}$/.test(cleanCustom) &&
    !selectors.includes(cleanCustom)
  ) {
    selectors.unshift(cleanCustom);
  }

  const dkimSelectorsFound: string[] = [];
  await Promise.all(
    selectors.map(async (sel) => {
      const host = `${sel}._domainkey.${domain}`;
      const [txts, cnames] = await Promise.all([
        queryDohRecords(host, "TXT"),
        queryDohRecords(host, "CNAME"),
      ]);
      if (cnames.length > 0 || txts.some((t) => t.toLowerCase().includes("p="))) {
        dkimSelectorsFound.push(sel);
      }
    })
  );

  let spfLookupEstimate = 0;
  if (spfRecord) {
    const tokens = spfRecord.toLowerCase().split(/\s+/);
    for (const tok of tokens) {
      if (
        tok.startsWith("include:") ||
        tok.startsWith("redirect=") ||
        tok === "a" ||
        tok.startsWith("a:") ||
        tok === "mx" ||
        tok.startsWith("mx:") ||
        tok.startsWith("ptr") ||
        tok.startsWith("exists:")
      ) {
        spfLookupEstimate += 1;
      }
    }
  }

  const findings: ToolFinding[] = [];

  findings.push({
    id: "mx",
    label: "Mail Routing (MX)",
    status: mxRecords.length > 0 ? "pass" : "info",
    summary:
      mxRecords.length > 0
        ? `Mail routes via ${mailProvider} (${mxRecords.length} MX record${mxRecords.length > 1 ? "s" : ""}).`
        : "No MX records found on this domain.",
    detail:
      mxRecords.map((m) => `${m.priority} ${m.exchange}`).join("\n") || undefined,
  });

  let spfOk = false;
  if (spfRecords.length === 0) {
    findings.push({
      id: "spf",
      label: "SPF Sender Authorization",
      status: "fail",
      summary:
        "No SPF record published. Anyone can try forging email from your domain.",
      recommendation:
        "Add a TXT record for your mail provider (use our SPF & DMARC Builder below).",
    });
  } else if (spfRecords.length > 1) {
    findings.push({
      id: "spf",
      label: "SPF Sender Authorization",
      status: "fail",
      summary: `${spfRecords.length} separate SPF records found—RFC rules invalidate domains with >1 SPF record.`,
      recommendation: "Merge all senders into one single v=spf1 TXT record.",
      detail: spfRecords.join("\n"),
    });
  } else if (spfRecord) {
    const low = spfRecord.toLowerCase();
    if (low.includes("+all")) {
      findings.push({
        id: "spf",
        label: "SPF Sender Authorization",
        status: "fail",
        summary:
          "SPF ends in +all, letting any server worldwide send mail as your company.",
        recommendation: "Change +all to ~all or -all immediately.",
        detail: spfRecord,
      });
    } else if (spfLookupEstimate > 10) {
      findings.push({
        id: "spf",
        label: "SPF Sender Authorization",
        status: "fail",
        summary: `SPF references ${spfLookupEstimate} DNS lookup mechanisms (limit is 10), causing PermError delivery failures.`,
        recommendation: "Remove unused include: entries or flatten IP ranges.",
        detail: spfRecord,
      });
    } else if (
      low.includes("?all") ||
      (!low.includes("-all") && !low.includes("~all"))
    ) {
      findings.push({
        id: "spf",
        label: "SPF Sender Authorization",
        status: "warn",
        summary: "SPF record lacks a firm ~all or -all qualifier.",
        recommendation: "End the SPF record with ~all or -all.",
        detail: spfRecord,
      });
    } else {
      spfOk = true;
      findings.push({
        id: "spf",
        label: "SPF Sender Authorization",
        status: spfLookupEstimate >= 8 ? "warn" : "pass",
        summary:
          spfLookupEstimate >= 8
            ? `Valid SPF, but ${spfLookupEstimate}/10 DNS lookups used (close to RFC limit).`
            : `Valid SPF policy (${spfLookupEstimate}/10 DNS lookups used).`,
        detail: spfRecord,
      });
    }
  }

  let dmarcEnforced = false;
  if (!dmarcRecord) {
    findings.push({
      id: "dmarc",
      label: "DMARC Anti-Spoofing Policy",
      status: "fail",
      summary:
        "No DMARC record found. Receiving servers don't know to block forged emails.",
      recommendation:
        "Publish a _dmarc TXT record starting with p=none + rua=, then step up to p=quarantine or p=reject.",
    });
  } else {
    const pol =
      dmarcRecord.toLowerCase().match(/\bp=(none|quarantine|reject)\b/)?.[1] ??
      "unknown";
    if (pol === "quarantine" || pol === "reject") {
      dmarcEnforced = true;
      findings.push({
        id: "dmarc",
        label: "DMARC Anti-Spoofing Policy",
        status: "pass",
        summary: `DMARC actively blocks or quarantines spoofed mail (p=${pol}).`,
        detail: dmarcRecord,
      });
    } else {
      findings.push({
        id: "dmarc",
        label: "DMARC Anti-Spoofing Policy",
        status: "warn",
        summary: `DMARC is monitoring-only (p=${pol})—spoofed emails still reach inboxes.`,
        recommendation:
          "Review DMARC reports, then move to p=quarantine or p=reject.",
        detail: dmarcRecord,
      });
    }
  }

  findings.push({
    id: "dkim",
    label: "DKIM Cryptographic Signing",
    status: dkimSelectorsFound.length > 0 ? "pass" : "warn",
    summary:
      dkimSelectorsFound.length > 0
        ? `DKIM key found for selector(s): ${dkimSelectorsFound.join(", ")}.`
        : "No standard DKIM selector found (try entering a custom selector if your host gave you one).",
    recommendation:
      dkimSelectorsFound.length === 0
        ? "Verify DKIM signing is enabled in Microsoft 365 Defender or Google Workspace Admin."
        : undefined,
  });

  const hasMtaSts = mtaStsRaw.some((t) => t.toLowerCase().includes("v=stsv1"));
  const hasBimi = bimiRaw.some((t) => t.toLowerCase().includes("v=bimi1"));

  findings.push({
    id: "transport",
    label: "MTA-STS & BIMI (Advanced Mail Trust)",
    status: hasMtaSts ? "pass" : "info",
    summary: `MTA-STS: ${hasMtaSts ? "Published" : "Not set"} · BIMI Logo: ${hasBimi ? "Published" : "Not set"}.`,
  });

  const spoofingRisk: EmailVerifyReport["spoofingRisk"] =
    spfOk && dmarcEnforced
      ? "Low Risk"
      : spfOk || dmarcRecord
        ? "Moderate Risk"
        : "High Spoofing Risk";

  return {
    domain,
    checkedAt: new Date().toISOString(),
    mailProvider,
    spoofingRisk,
    spfLookupEstimate,
    mxRecords,
    spfRecord,
    dmarcRecord,
    dkimSelectorsFound,
    findings,
  };
}

export async function verifyWebsiteSecurity(
  domain: string
): Promise<WebVerifyReport> {
  const [apexV4, wwwV4] = await Promise.all([
    queryDohRecords(domain, "A"),
    queryDohRecords(`www.${domain}`, "A"),
  ]);

  if ([...apexV4, ...wwwV4].some((ip) => isPrivateOrReservedIp(ip))) {
    throw new Error(
      "This website resolves to a private or reserved IP address and cannot be checked."
    );
  }

  const webHost =
    apexV4.length > 0 ? domain : wwwV4.length > 0 ? `www.${domain}` : "";
  if (!webHost) {
    throw new Error(
      `No public website A record found for ${domain} or www.${domain}.`
    );
  }

  const [{ response: httpRes }, httpsResult, { response: secTxtRes }, { response: robotsRes }] =
    await Promise.all([
      safeFetchHeadOrGet(`http://${webHost}/`, "HEAD"),
      fetchHttpsFollowingLocalRedirects(webHost, domain),
      safeFetchHeadOrGet(`https://${webHost}/.well-known/security.txt`, "HEAD"),
      safeFetchHeadOrGet(`https://${webHost}/robots.txt`, "HEAD"),
    ]);

  const httpsRes = httpsResult.response;
  const findings: ToolFinding[] = [];
  const tlsTrusted = Boolean(httpsRes);

  if (!httpsRes) {
    findings.push({
      id: "web-tls",
      label: "SSL / HTTPS Trust",
      status: "fail",
      summary: `Could not complete a trusted HTTPS request to ${webHost}.`,
      recommendation:
        "Verify SSL is installed, not expired, and port 443 is open on your web host.",
      detail: httpsResult.error,
    });
  } else {
    findings.push({
      id: "web-tls",
      label: "SSL / HTTPS Trust",
      status: "pass",
      summary: `Trusted HTTPS connection succeeded on ${webHost} (HTTP ${httpsRes.status}).`,
    });
  }

  if (!httpRes) {
    findings.push({
      id: "web-redirect",
      label: "HTTP → HTTPS Redirect",
      status: "info",
      summary: "Plain HTTP port 80 did not respond.",
    });
  } else if (
    httpRes.status >= 300 &&
    httpRes.status < 400 &&
    httpRes.headers.get("location")?.toLowerCase().startsWith("https://")
  ) {
    findings.push({
      id: "web-redirect",
      label: "HTTP → HTTPS Redirect",
      status: "pass",
      summary: `HTTP cleanly redirects to HTTPS (${httpRes.status}).`,
    });
  } else {
    findings.push({
      id: "web-redirect",
      label: "HTTP → HTTPS Redirect",
      status: "warn",
      summary: `HTTP returned ${httpRes.status} instead of redirecting directly to HTTPS.`,
      recommendation:
        "Configure a permanent 301/308 redirect from http:// to https://.",
    });
  }

  const hdrs = httpsRes?.headers;
  const headerChecks = [
    {
      name: "Strict-Transport-Security",
      present: Boolean(hdrs?.get("strict-transport-security")),
      value: hdrs?.get("strict-transport-security") ?? undefined,
    },
    {
      name: "Content-Security-Policy",
      present: Boolean(hdrs?.get("content-security-policy")),
      value: hdrs?.get("content-security-policy") ?? undefined,
    },
    {
      name: "X-Frame-Options",
      present: Boolean(
        hdrs?.get("x-frame-options") ||
          hdrs
            ?.get("content-security-policy")
            ?.toLowerCase()
            .includes("frame-ancestors")
      ),
      value: hdrs?.get("x-frame-options") ?? undefined,
    },
    {
      name: "X-Content-Type-Options",
      present: hdrs?.get("x-content-type-options")?.toLowerCase() === "nosniff",
      value: hdrs?.get("x-content-type-options") ?? undefined,
    },
    {
      name: "Referrer-Policy",
      present: Boolean(hdrs?.get("referrer-policy")),
      value: hdrs?.get("referrer-policy") ?? undefined,
    },
    {
      name: "Permissions-Policy",
      present: Boolean(hdrs?.get("permissions-policy")),
      value: hdrs?.get("permissions-policy") ?? undefined,
    },
  ];

  const presentCount = headerChecks.filter((h) => h.present).length;
  const headerGrade: WebVerifyReport["headerGrade"] = !tlsTrusted
    ? "F"
    : presentCount >= 5
      ? "A"
      : presentCount >= 4
        ? "B"
        : presentCount >= 2
          ? "C"
          : "D";

  const poweredBy = hdrs?.get("x-powered-by");
  const serverHdr = hdrs?.get("server");
  if (poweredBy) {
    findings.push({
      id: "web-leak",
      label: "Stack Fingerprinting",
      status: "info",
      summary: `X-Powered-By advertises "${poweredBy}".`,
      recommendation:
        "Strip X-Powered-By headers in your web server or framework config.",
    });
  } else if (serverHdr) {
    findings.push({
      id: "web-server",
      label: "Server Banner",
      status: "info",
      summary: `Server header: ${serverHdr}.`,
    });
  }

  findings.push({
    id: "web-files",
    label: "Site Hygiene Files",
    status: "info",
    summary: `robots.txt: ${robotsRes && robotsRes.status < 400 ? "Present" : "Not found"} · security.txt: ${
      secTxtRes && secTxtRes.status < 400 ? "Present" : "Not set"
    }.`,
  });

  return {
    domain,
    webHost,
    checkedAt: new Date().toISOString(),
    headerGrade,
    tlsProtocol: tlsTrusted ? "TLS (Verified)" : undefined,
    headers: headerChecks,
    findings,
  };
}

export interface ExecutiveActionItem {
  id: string;
  severity: "urgent" | "recommended";
  area: "Domain" | "Email" | "Website";
  title: string;
  plainMeaning: string;
  nextStep: string;
  toolKey: "domain" | "email" | "web";
}

export interface ExecutiveAreaSnapshot {
  key: "domain" | "email" | "web";
  label: string;
  status: "solid" | "attention" | "action";
  headline: string;
  plainNote: string;
}

export interface ExecutiveSummaryReport {
  domain: string;
  checkedAt: string;
  overallScore: number;
  verdictLabel: "Strong Foundation" | "Needs a Few Fixes" | "Action Needed Soon";
  narrative: string;
  counts: {
    pass: number;
    warn: number;
    fail: number;
    info: number;
  };
  areas: ExecutiveAreaSnapshot[];
  priorities: ExecutiveActionItem[];
  highlights: string[];
}

function summarizeAreaStatus(findings: ToolFinding[]): "solid" | "attention" | "action" {
  if (findings.some((f) => f.status === "fail")) return "action";
  if (findings.some((f) => f.status === "warn")) return "attention";
  return "solid";
}

function toPlainMeaning(finding: ToolFinding, area: "Domain" | "Email" | "Website"): string {
  switch (finding.id) {
    case "spf":
      return "Your domain doesn't clearly list which servers are allowed to send email for you—making it easier for scammers to fake emails from your company or for real emails to land in spam.";
    case "dmarc":
      return "Even if a scammer spoofs your company name on a fake invoice or wire request, outside inboxes aren't told to block it. Third-party compliance reviews routinely check for this.";
    case "dkim":
      return "We didn't detect a standard digital email signature, which helps prove your outgoing emails weren't tampered with in transit.";
    case "dom-expiry":
      return "Your domain name is close to expiring. If a domain lapses, both your website and company email go dark immediately.";
    case "dom-lock":
      return "A domain transfer lock wasn't confirmed. Keeping it locked stops anyone from moving your domain away from your account if a password leaks.";
    case "dom-ns":
      return "Your domain doesn't have redundant DNS servers, which creates a single point of failure for email and your website.";
    case "dom-subdomains":
      return "Remote-access web addresses (like VPN or remote desktop) are visible in public DNS, so attackers know where to knock if MFA isn't enforced.";
    case "web-tls":
      return "Visitors trying to reach your website over HTTPS ran into an SSL security error, which triggers scary browser warnings and drives customers away.";
    case "web-redirect":
      return "People typing your web address without 'https://' aren't automatically redirected to the encrypted version of your site.";
    default:
      return `${area} check flagged an item: ${finding.summary}`;
  }
}

export async function runExecutiveSummary(
  domain: string
): Promise<ExecutiveSummaryReport> {
  const [domRes, emailRes, webRes] = await Promise.allSettled([
    verifyDomainOwnership(domain),
    verifyEmailSecurity(domain),
    verifyWebsiteSecurity(domain),
  ]);

  const dom = domRes.status === "fulfilled" ? domRes.value : null;
  const email = emailRes.status === "fulfilled" ? emailRes.value : null;
  const web = webRes.status === "fulfilled" ? webRes.value : null;

  if (!dom && !email && !web) {
    const firstErr =
      (domRes.status === "rejected" && domRes.reason instanceof Error
        ? domRes.reason.message
        : "") || "Unable to verify this domain right now.";
    throw new Error(firstErr);
  }

  const allFindings: { area: "Domain" | "Email" | "Website"; toolKey: "domain" | "email" | "web"; item: ToolFinding }[] = [
    ...(dom?.findings.map((item) => ({ area: "Domain" as const, toolKey: "domain" as const, item })) ?? []),
    ...(email?.findings.map((item) => ({ area: "Email" as const, toolKey: "email" as const, item })) ?? []),
    ...(web?.findings.map((item) => ({ area: "Website" as const, toolKey: "web" as const, item })) ?? []),
  ];

  const counts = { pass: 0, warn: 0, fail: 0, info: 0 };
  let earned = 0;
  let possible = 0;

  for (const { item } of allFindings) {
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

  const overallScore =
    possible === 0 ? 100 : Math.round((earned / possible) * 100);
  const verdictLabel: ExecutiveSummaryReport["verdictLabel"] =
    counts.fail > 0 || overallScore < 60
      ? "Action Needed Soon"
      : counts.warn > 0 || overallScore < 85
        ? "Needs a Few Fixes"
        : "Strong Foundation";

  // Area snapshots
  const areas: ExecutiveAreaSnapshot[] = [];

  if (dom) {
    const st = summarizeAreaStatus(dom.findings);
    areas.push({
      key: "domain",
      label: "Domain Ownership & Lock",
      status: st,
      headline: dom.registrar.startsWith("Unavailable")
        ? "DNS active; verify registrar login"
        : `Held at ${dom.registrar}`,
      plainNote: dom.transferLocked
        ? `Transfer lock is ON${typeof dom.daysUntilExpiry === "number" ? ` and domain renews in ${dom.daysUntilExpiry} days.` : "."}`
        : `Make sure transfer lock is turned ON and auto-renew uses a company card.`,
    });
  }

  if (email) {
    const st = summarizeAreaStatus(email.findings);
    areas.push({
      key: "email",
      label: "Email & Anti-Spoofing",
      status: st,
      headline: `${email.mailProvider} · ${email.spoofingRisk}`,
      plainNote:
        email.spoofingRisk === "Low Risk"
          ? "SPF and DMARC are both enforcing, helping block fake invoice emails."
          : email.spoofingRisk === "Moderate Risk"
            ? "Basic mail routing works, but anti-spoofing rules aren't fully locked down yet."
            : "Missing key anti-spoofing rules—scammers can try impersonating your domain.",
    });
  }

  if (web) {
    const st =
      web.headerGrade === "F"
        ? "action"
        : web.headerGrade === "C" || web.headerGrade === "D"
          ? "attention"
          : summarizeAreaStatus(web.findings);
    areas.push({
      key: "web",
      label: "Website & SSL Security",
      status: st,
      headline: `${web.tlsProtocol ? "HTTPS Active" : "SSL Issue"} · Header Grade ${web.headerGrade}`,
      plainNote: web.tlsProtocol
        ? `Visitors connect over an encrypted SSL connection (security header grade: ${web.headerGrade}).`
        : "Your website did not complete a trusted HTTPS check and may show browser warnings.",
    });
  } else {
    areas.push({
      key: "web",
      label: "Website & SSL Security",
      status: "attention",
      headline: "No public website detected",
      plainNote: `No public website A record responded on ${domain} or www.${domain}.`,
    });
  }

  // Prioritized plain-English action list (fails first, then warns)
  const priorities: ExecutiveActionItem[] = [];
  const actionable = allFindings
    .filter((f) => f.item.status === "fail" || f.item.status === "warn")
    .sort((a, b) => (a.item.status === "fail" ? -1 : 1) - (b.item.status === "fail" ? -1 : 1));

  for (const { area, toolKey, item } of actionable) {
    priorities.push({
      id: `${toolKey}-${item.id}`,
      severity: item.status === "fail" ? "urgent" : "recommended",
      area,
      title: item.label,
      plainMeaning: toPlainMeaning(item, area),
      nextStep:
        item.recommendation ||
        `Open the ${area} tool to review the technical details.`,
      toolKey,
    });
  }

  // Check if web headers were grade C/D/F even if individual findings passed
  if (web && (web.headerGrade === "C" || web.headerGrade === "D")) {
    const missingHdrs = web.headers
      .filter((h) => !h.present)
      .map((h) => h.name);
    priorities.push({
      id: "web-headers-grade",
      severity: "recommended",
      area: "Website",
      title: `Browser Security Headers (Grade ${web.headerGrade})`,
      plainMeaning: `Your website works over HTTPS, but is missing ${missingHdrs.length} protective browser rules (${missingHdrs.slice(0, 3).join(", ")}${missingHdrs.length > 3 ? ", etc." : ""}) that help block clickjacking and unsafe embeds.`,
      nextStep:
        "Have your web host or developer add the missing security headers—simple one-time configuration.",
      toolKey: "web",
    });
  }

  const highlights = allFindings
    .filter((f) => f.item.status === "pass")
    .slice(0, 5)
    .map((f) => `${f.area}: ${f.item.summary}`);

  // Build plain-English 2-3 sentence narrative
  const urgentCount = priorities.filter((p) => p.severity === "urgent").length;
  const recCount = priorities.filter((p) => p.severity === "recommended").length;

  const emailSentence = email
    ? `Your email runs through ${email.mailProvider} (${email.spoofingRisk.toLowerCase()}).`
    : "We could not confirm your mail provider.";
  const webSentence = web?.tlsProtocol
    ? `Your website loads securely over HTTPS with a ${web.headerGrade} security-header grade.`
    : web
      ? "Your website ran into an HTTPS/SSL error that visitors will notice."
      : "No public website responded on this domain.";
  const actionSentence =
    urgentCount > 0
      ? `There ${urgentCount === 1 ? "is 1 urgent issue" : `are ${urgentCount} urgent issues`} worth fixing right away${recCount > 0 ? ` (plus ${recCount} quick cleanup item${recCount > 1 ? "s" : ""})` : ""}.`
      : recCount > 0
        ? `No urgent emergencies showed up, though there ${recCount === 1 ? "is 1 straightforward improvement" : `are ${recCount} straightforward improvements`} to tighten things up.`
        : "Everything we can verify publicly looks clean and well-configured.";

  return {
    domain,
    checkedAt: new Date().toISOString(),
    overallScore,
    verdictLabel,
    narrative: `${emailSentence} ${webSentence} ${actionSentence}`,
    counts,
    areas,
    priorities,
    highlights,
  };
}
