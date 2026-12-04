import * as dns from "node:dns/promises";
import {
  CheckStatus,
  detectMailProvider,
  inspectTls,
  isPrivateOrReservedIp,
  safeDns,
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
      (item) => Array.isArray(item) && item[0] === "fn" && typeof item[3] === "string"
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
    safeDns(() => dns.resolve4(domain), [] as string[]),
    safeDns(() => dns.resolve6(domain), [] as string[]),
    safeDns(() => dns.resolveNs(domain), [] as string[]),
    safeDns(
      () => dns.resolveCaa(domain),
      [] as { critical: number; issue?: string; issuewild?: string; iodef?: string }[]
    ),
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
  const caaList = caaRecords.map(
    (c) => c.issue || c.issuewild || c.iodef || "caa"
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
      status: daysUntilExpiry < 30 ? "fail" : daysUntilExpiry < 90 ? "warn" : "pass",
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
    status: nsRecords.length >= 2 ? "pass" : nsRecords.length === 1 ? "warn" : "fail",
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
    status: caaList.length > 0 ? "pass" : "info",
    summary:
      caaList.length > 0
        ? `CAA restricts SSL issuance to: ${caaList.join(", ")}.`
        : "No CAA record set—any public Certificate Authority could issue SSL if tricked.",
    recommendation:
      caaList.length === 0
        ? "Add a CAA DNS record authorizing only your chosen SSL certificate issuer."
        : undefined,
  });

  const remoteSubs = ["vpn", "remote", "rdp", "citrix", "ftp", "mail"];
  const exposed: string[] = [];
  await Promise.all(
    remoteSubs.map(async (sub) => {
      const fqdn = `${sub}.${domain}`;
      const ips = await safeDns(() => dns.resolve4(fqdn), [] as string[]);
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
    caaRecords: caaList,
    findings,
  };
}

export async function verifyEmailSecurity(
  domain: string,
  customSelector?: string
): Promise<EmailVerifyReport> {
  const [mxRaw, txtRaw, dmarcRaw, mtaStsRaw, bimiRaw] = await Promise.all([
    safeDns(() => dns.resolveMx(domain), [] as { exchange: string; priority: number }[]),
    safeDns(() => dns.resolveTxt(domain), [] as string[][]),
    safeDns(() => dns.resolveTxt(`_dmarc.${domain}`), [] as string[][]),
    safeDns(() => dns.resolveTxt(`_mta-sts.${domain}`), [] as string[][]),
    safeDns(() => dns.resolveTxt(`default._bimi.${domain}`), [] as string[][]),
  ]);

  const mxRecords = mxRaw.slice().sort((a, b) => a.priority - b.priority);
  const mailProvider = detectMailProvider(mxRecords.map((m) => m.exchange));

  const flatTxts = txtRaw.map((c) => c.join(""));
  const spfRecords = flatTxts.filter((t) => t.toLowerCase().startsWith("v=spf1"));
  const spfRecord = spfRecords[0];

  const dmarcRecords = dmarcRaw
    .map((c) => c.join(""))
    .filter((t) => t.toLowerCase().startsWith("v=dmarc1"));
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
        safeDns(() => dns.resolveTxt(host), [] as string[][]),
        safeDns(() => dns.resolveCname(host), [] as string[]),
      ]);
      if (
        cnames.length > 0 ||
        txts.some((c) => c.join("").toLowerCase().includes("p="))
      ) {
        dkimSelectorsFound.push(sel);
      }
    })
  );

  // Estimate SPF DNS lookup mechanisms (RFC 7208 max 10)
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
    detail: mxRecords.map((m) => `${m.priority} ${m.exchange}`).join("\n") || undefined,
  });

  let spfOk = false;
  if (spfRecords.length === 0) {
    findings.push({
      id: "spf",
      label: "SPF Sender Authorization",
      status: "fail",
      summary: "No SPF record published. Anyone can try forging email from your domain.",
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
        summary: "SPF ends in +all, letting any server worldwide send mail as your company.",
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
    } else if (low.includes("?all") || (!low.includes("-all") && !low.includes("~all"))) {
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
      summary: "No DMARC record found. Receiving servers don't know to block forged emails.",
      recommendation:
        "Publish a _dmarc TXT record starting with p=none + rua=, then step up to p=quarantine or p=reject.",
    });
  } else {
    const polMatch = dmarcRecord.toLowerCase().match(/\bp=(none|quarantine|reject)\b/);
    const pol = polMatch?.[1] ?? "unknown";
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
        recommendation: "Review DMARC reports, then move to p=quarantine or p=reject.",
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

  const hasMtaSts = mtaStsRaw.some((c) =>
    c.join("").toLowerCase().includes("v=stsv1")
  );
  const hasBimi = bimiRaw.some((c) =>
    c.join("").toLowerCase().includes("v=bimi1")
  );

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
    safeDns(() => dns.resolve4(domain), [] as string[]),
    safeDns(() => dns.resolve4(`www.${domain}`), [] as string[]),
  ]);

  if ([...apexV4, ...wwwV4].some((ip) => isPrivateOrReservedIp(ip))) {
    throw new Error(
      "This website resolves to a private or reserved IP address and cannot be checked."
    );
  }

  const webHost = apexV4.length > 0 ? domain : wwwV4.length > 0 ? `www.${domain}` : "";
  if (!webHost) {
    throw new Error(`No public website A record found for ${domain} or www.${domain}.`);
  }

  const [tlsInfo, httpRes, secTxtRes, robotsRes] = await Promise.all([
    inspectTls(webHost),
    safeFetchHeadOrGet(`http://${webHost}/`, "HEAD"),
    safeFetchHeadOrGet(`https://${webHost}/.well-known/security.txt`, "HEAD"),
    safeFetchHeadOrGet(`https://${webHost}/robots.txt`, "HEAD"),
  ]);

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

  const findings: ToolFinding[] = [];

  if (!tlsInfo.reachable) {
    findings.push({
      id: "web-tls",
      label: "SSL / TLS Certificate",
      status: "fail",
      summary: `Could not complete TLS handshake on ${webHost}:443.`,
      recommendation: "Verify SSL is installed and port 443 is open on your web host.",
      detail: tlsInfo.authError,
    });
  } else if (!tlsInfo.authorized || (tlsInfo.daysRemaining ?? 0) < 0) {
    findings.push({
      id: "web-tls",
      label: "SSL / TLS Certificate",
      status: "fail",
      summary: `SSL certificate failed browser trust validation (${tlsInfo.authError || "expired or self-signed"}).`,
      recommendation: "Renew or reissue your SSL certificate immediately.",
    });
  } else {
    const days = tlsInfo.daysRemaining ?? 0;
    findings.push({
      id: "web-tls",
      label: "SSL / TLS Certificate",
      status: days < 21 ? "warn" : "pass",
      summary: `Valid ${tlsInfo.protocol ?? "TLS"} certificate (${days} days remaining, issuer: ${tlsInfo.issuer}).`,
      recommendation: days < 21 ? "Verify automatic SSL renewal is active." : undefined,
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
      recommendation: "Configure a permanent 301/308 redirect from http:// to https://.",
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
          hdrs?.get("content-security-policy")?.toLowerCase().includes("frame-ancestors")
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
  const headerGrade: WebVerifyReport["headerGrade"] =
    !tlsInfo.reachable || !tlsInfo.authorized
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
      recommendation: "Strip X-Powered-By headers in your web server or framework config.",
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
    tlsProtocol: tlsInfo.protocol,
    certIssuer: tlsInfo.issuer,
    certValidTo: tlsInfo.validTo,
    certDaysRemaining: tlsInfo.daysRemaining,
    headers: headerChecks,
    findings,
  };
}
