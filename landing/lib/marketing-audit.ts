import {
  isPrivateOrReservedIp,
  queryDohRecords,
} from "@/lib/checkup";
import type { ToolFinding } from "@/lib/security-tools";

const MAX_HTML_BYTES = 300_000;
const MAX_LINKS_TO_CHECK = 8;
const STOP_WORDS = new Set(
  [
    "about",
    "after",
    "also",
    "and",
    "are",
    "been",
    "but",
    "can",
    "for",
    "from",
    "has",
    "have",
    "into",
    "its",
    "more",
    "not",
    "our",
    "out",
    "that",
    "the",
    "their",
    "this",
    "through",
    "was",
    "were",
    "what",
    "when",
    "which",
    "with",
    "your",
  ]
);

export interface MarketingAuditReport {
  domain: string;
  checkedAt: string;
  pageUrl: string;
  pageTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  seoScore: number;
  wordCount: number;
  headings: { h1: number; h2: number };
  topTerms: { term: string; count: number }[];
  serverSoftware: ServerSoftwareStatus | null;
  links: {
    internalFound: number;
    externalFound: number;
    checked: number;
    sampled: number;
    unableToCheck: number;
    broken: { url: string; status: number }[];
  };
  findings: ToolFinding[];
}

export interface ServerSoftwareStatus {
  product: string;
  version: string;
  status: "current" | "update-available" | "unsupported" | "unknown" | "unavailable";
  latestVersion?: string;
  latestReleaseDate?: string;
  eolDate?: string;
  sourceUrl: string;
  note?: string;
}

interface PageResult {
  response: Response;
  url: string;
  html: string;
}

interface SoftwareRelease {
  cycle?: unknown;
  latest?: unknown;
  latestReleaseDate?: unknown;
  eol?: unknown;
}

function isSoftwareRelease(value: unknown): value is SoftwareRelease {
  return (
    typeof value === "object" &&
    value !== null &&
    "cycle" in value &&
    typeof value.cycle === "string"
  );
}

const SOFTWARE_PRODUCTS = {
  nginx: {
    name: "nginx",
    source: "https://endoflife.date/api/nginx.json",
    page: "https://endoflife.date/nginx",
  },
  apache: {
    name: "Apache HTTP Server",
    source: "https://endoflife.date/api/apache-http-server.json",
    page: "https://endoflife.date/apache-http-server",
  },
  php: {
    name: "PHP",
    source: "https://endoflife.date/api/php.json",
    page: "https://endoflife.date/php",
  },
} as const;

type SoftwareProductKey = keyof typeof SOFTWARE_PRODUCTS;

function detectServerSoftware(headers: Headers): {
  product: SoftwareProductKey;
  version: string;
} | null {
  const server = headers.get("server") ?? "";
  const poweredBy = headers.get("x-powered-by") ?? "";
  const signals: [SoftwareProductKey, RegExp, string][] = [
    ["nginx", /\bnginx\/(\d+(?:\.\d+){1,2})/i, server],
    ["apache", /\bApache\/(\d+(?:\.\d+){1,2})/i, server],
    ["php", /\bPHP\/(\d+(?:\.\d+){1,2})/i, poweredBy],
  ];

  for (const [product, pattern, signal] of signals) {
    const match = signal.match(pattern);
    if (match?.[1]) return { product, version: match[1] };
  }
  return null;
}

async function checkServerSoftware(
  headers: Headers
): Promise<ServerSoftwareStatus | null> {
  const detected = detectServerSoftware(headers);
  if (!detected) return null;
  const product = SOFTWARE_PRODUCTS[detected.product];
  const sourceUrl = product.page;

  try {
    const response = await fetch(product.source, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) {
      throw new Error(`Release data API returned HTTP ${response.status}.`);
    }

    const releases: unknown = await response.json();
    if (!Array.isArray(releases)) {
      throw new Error("Release data API returned an unexpected response.");
    }
    const cycle = detected.version.split(".").slice(0, 2).join(".");
    const release = releases.filter(isSoftwareRelease).find((item) => item.cycle === cycle);
    if (!release || typeof release.latest !== "string") {
      return {
        product: product.name,
        version: detected.version,
        status: "unknown",
        sourceUrl,
        note: "This reported release series was not found in the lifecycle dataset.",
      };
    }

    const eolDate = typeof release.eol === "string" ? release.eol : undefined;
    const endOfLife =
      release.eol === true ||
      (eolDate !== undefined &&
        !Number.isNaN(Date.parse(eolDate)) &&
        Date.parse(eolDate) <= Date.now());
    const status = endOfLife
      ? "unsupported"
      : release.latest === detected.version
        ? "current"
        : "update-available";

    return {
      product: product.name,
      version: detected.version,
      status,
      latestVersion: release.latest,
      latestReleaseDate:
        typeof release.latestReleaseDate === "string"
          ? release.latestReleaseDate
          : undefined,
      eolDate,
      sourceUrl,
    };
  } catch (error) {
    return {
      product: product.name,
      version: detected.version,
      status: "unavailable",
      sourceUrl,
      note:
        error instanceof Error
          ? error.message
          : "Could not retrieve lifecycle data.",
    };
  }
}

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const point = Number(code);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => {
      const point = parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    });
}

function getAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const attributePattern =
    /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let match: RegExpExecArray | null;

  while ((match = attributePattern.exec(tag))) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attributes[name] = value;
  }
  return attributes;
}

function readTagAttribute(
  html: string,
  tagName: string,
  attribute: string,
  predicate?: (attributes: Record<string, string>) => boolean
): string | null {
  const tags = html.match(new RegExp(`<${tagName}\\b[^>]*>`, "gi")) ?? [];
  for (const tag of tags) {
    const attributes = getAttributes(tag);
    if (predicate && !predicate(attributes)) continue;
    const value = attributes[attribute];
    if (value) return decodeHtml(value.trim());
  }
  return null;
}

function extractText(html: string): string {
  return decodeHtml(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractTerms(text: string): { term: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const match of text.toLowerCase().matchAll(/[a-z][a-z'-]{2,}/g)) {
    const term = match[0].replace(/^'+|'+$/g, "");
    if (term.length > 2 && !STOP_WORDS.has(term)) {
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, 10);
}

async function readHtml(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let html = "";
  let bytesRead = 0;
  try {
    while (bytesRead < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = MAX_HTML_BYTES - bytesRead;
      const chunk = value.subarray(0, remaining);
      bytesRead += chunk.byteLength;
      html += decoder.decode(chunk, { stream: true });
      if (chunk.byteLength < value.byteLength) {
        await reader.cancel();
        break;
      }
    }
    return html + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function fetchPage(url: string): Promise<Response | null> {
  try {
    return await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(4500),
      headers: { "User-Agent": "proc0-website-growth-audit/1.0" },
    });
  } catch {
    return null;
  }
}

async function checkInternalLink(url: string): Promise<number | null> {
  const expectedHost = new URL(url).hostname.toLowerCase();
  let currentUrl = url;

  for (let hop = 0; hop < 4; hop++) {
    const response = await fetchPage(currentUrl);
    if (!response) return null;

    if (response.status < 300 || response.status >= 400) {
      await response.body?.cancel();
      return response.status;
    }

    const location = response.headers.get("location");
    if (!location) {
      await response.body?.cancel();
      return response.status;
    }
    const nextUrl = new URL(location, currentUrl);
    await response.body?.cancel();
    if (
      !["http:", "https:"].includes(nextUrl.protocol) ||
      nextUrl.hostname.toLowerCase() !== expectedHost
    ) {
      return response.status;
    }
    currentUrl = nextUrl.toString();
  }
  return null;
}

async function getHomepage(
  domain: string,
  webHost: string
): Promise<PageResult> {
  const allowedHosts = new Set([domain, `www.${domain}`]);
  let url = `https://${webHost}/`;

  for (let hop = 0; hop < 4; hop++) {
    const response = await fetchPage(url);
    if (!response) {
      throw new Error("The website did not respond to a secure page request.");
    }
    if (response.status < 300 || response.status >= 400) {
      return { response, url, html: await readHtml(response) };
    }

    const location = response.headers.get("location");
    if (!location) {
      await response.body?.cancel();
      return { response, url, html: "" };
    }
    const nextUrl = new URL(location, url);
    await response.body?.cancel();
    if (
      nextUrl.protocol !== "https:" ||
      !allowedHosts.has(nextUrl.hostname.toLowerCase())
    ) {
      throw new Error(
        "The website redirects outside its secure domain; audit stopped safely."
      );
    }
    url = nextUrl.toString();
  }

  throw new Error("The website exceeded the secure redirect limit.");
}

function collectLinks(
  html: string,
  pageUrl: string
): { internal: string[]; internalFound: number; externalCount: number } {
  const page = new URL(pageUrl);
  const internal = new Set<string>();
  let externalCount = 0;
  const anchors = html.match(/<a\b[^>]*>/gi) ?? [];

  for (const anchor of anchors) {
    const href = getAttributes(anchor).href?.trim();
    if (!href || /^(#|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const target = new URL(decodeHtml(href), page);
      if (!["http:", "https:"].includes(target.protocol)) continue;
      if (target.hostname.toLowerCase() === page.hostname.toLowerCase()) {
        target.hash = "";
        internal.add(target.toString());
      } else {
        externalCount++;
      }
    } catch {
      continue;
    }
  }
  return {
    internal: [...internal].slice(0, MAX_LINKS_TO_CHECK),
    internalFound: internal.size,
    externalCount,
  };
}

function makeFinding(
  id: string,
  label: string,
  status: ToolFinding["status"],
  summary: string,
  recommendation?: string,
  detail?: string
): ToolFinding {
  return { id, label, status, summary, recommendation, detail };
}

export async function runMarketingAudit(
  domain: string
): Promise<MarketingAuditReport> {
  const hosts = [domain, `www.${domain}`];
  const resolved = await Promise.all(
    hosts.map(async (host) => {
      const [ipv4, ipv6] = await Promise.all([
        queryDohRecords(host, "A"),
        queryDohRecords(host, "AAAA"),
      ]);
      return { host, ips: [...ipv4, ...ipv6] };
    })
  );
  if (resolved.some(({ ips }) => ips.some(isPrivateOrReservedIp))) {
    throw new Error(
      "This website resolves to a private or reserved IP address and cannot be audited."
    );
  }
  const webHost = resolved.find(({ ips }) => ips.length > 0)?.host;
  if (!webHost) {
    throw new Error(`No public website address found for ${domain} or www.${domain}.`);
  }

  const homepage = await getHomepage(domain, webHost);
  if (!homepage.response.ok) {
    throw new Error(
      `The website returned HTTP ${homepage.response.status} for its homepage.`
    );
  }

  const { html, url: pageUrl } = homepage;
  const serverSoftware = await checkServerSoftware(homepage.response.headers);
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? extractText(titleMatch[1]) : null;
  const metaDescription = readTagAttribute(
    html,
    "meta",
    "content",
    (attrs) => attrs.name?.toLowerCase() === "description"
  );
  const canonicalUrl = readTagAttribute(
    html,
    "link",
    "href",
    (attrs) => attrs.rel?.toLowerCase().split(/\s+/).includes("canonical") ?? false
  );
  const headingCounts = {
    h1: (html.match(/<h1\b/gi) ?? []).length,
    h2: (html.match(/<h2\b/gi) ?? []).length,
  };
  const imageTags = html.match(/<img\b[^>]*>/gi) ?? [];
  const missingAltCount = imageTags.filter(
    (tag) => !/\balt\s*=/i.test(tag)
  ).length;
  const visibleText = extractText(html);
  const wordCount = visibleText.match(/\b[\p{L}\p{N}'-]+\b/gu)?.length ?? 0;
  const links = collectLinks(html, pageUrl);
  const linkResults = await Promise.all(
    links.internal.map(async (link) => {
      return { url: link, status: await checkInternalLink(link) };
    })
  );
  const broken = linkResults.filter(
    (link): link is { url: string; status: number } =>
      link.status !== null &&
      link.status >= 400 &&
      ![401, 403, 429].includes(link.status)
  );
  const unableToCheck = linkResults.filter(
    (link) =>
      link.status === null || [401, 403, 429].includes(link.status)
  ).length;
  const checkedCount = linkResults.length - unableToCheck;
  const findings: ToolFinding[] = [];

  if (!pageTitle) {
    findings.push(
      makeFinding(
        "seo-title",
        "Search result title",
        "fail",
        "No page title was found, leaving search engines and visitors without a clear result headline.",
        "Add a unique, descriptive title for this page."
      )
    );
  } else if (pageTitle.length < 30 || pageTitle.length > 60) {
    findings.push(
      makeFinding(
        "seo-title",
        "Search result title",
        "warn",
        `The page title is ${pageTitle.length} characters; a concise, descriptive title around 30–60 characters is a useful starting point.`,
        "Rewrite the title to describe the service and location clearly."
      )
    );
  } else {
    findings.push(
      makeFinding("seo-title", "Search result title", "pass", "A descriptive-length page title is present.")
    );
  }

  if (!metaDescription) {
    findings.push(
      makeFinding(
        "seo-description",
        "Search description",
        "fail",
        "No meta description was found for search results.",
        "Write a unique description that explains the offer and gives visitors a reason to click."
      )
    );
  } else if (metaDescription.length < 70 || metaDescription.length > 170) {
    findings.push(
      makeFinding(
        "seo-description",
        "Search description",
        "warn",
        `The description is ${metaDescription.length} characters; review it for a clear, useful search-result preview.`,
        "Aim for a concise summary of the page's value and next step."
      )
    );
  } else {
    findings.push(
      makeFinding("seo-description", "Search description", "pass", "A useful-length search description is present.")
    );
  }

  findings.push(
    headingCounts.h1 === 1
      ? makeFinding("seo-heading", "Main page heading", "pass", "The page has one main H1 heading.")
      : makeFinding(
          "seo-heading",
          "Main page heading",
          headingCounts.h1 === 0 ? "fail" : "warn",
          `Found ${headingCounts.h1} H1 headings; a clear primary heading helps visitors understand the page.`,
          "Use one descriptive H1 and organize supporting sections with H2 headings."
        )
  );

  const hasViewport = /<meta\b[^>]*name\s*=\s*["']?viewport\b/i.test(html);
  findings.push(
    hasViewport
      ? makeFinding("seo-mobile", "Mobile layout hint", "pass", "A mobile viewport setting is present.")
      : makeFinding(
          "seo-mobile",
          "Mobile layout hint",
          "warn",
          "No mobile viewport setting was detected.",
          "Ensure the page has a responsive viewport and works well on phones."
        )
  );

  findings.push(
    missingAltCount === 0
      ? makeFinding("seo-images", "Image descriptions", "pass", "Images include alternative-text attributes.")
      : makeFinding(
          "seo-images",
          "Image descriptions",
          "warn",
          `${missingAltCount} of ${imageTags.length} images lack an alt attribute.`,
          "Add concise alt text to meaningful images; use empty alt text for decorative images."
        )
  );

  if (broken.length > 0) {
    findings.push(
      makeFinding(
        "seo-links",
        "Broken internal links",
        "fail",
        `${broken.length} of ${checkedCount} checked internal links returned an error response.`,
        "Repair these destinations or redirect them to the closest relevant page.",
        broken.map(({ status, url }) => `HTTP ${status} · ${url}`).join("\n")
      )
    );
  } else {
    findings.push(
      makeFinding(
        "seo-links",
        "Broken internal links",
        unableToCheck > 0 ? "info" : "pass",
        unableToCheck > 0
          ? `No broken responses found, but ${unableToCheck} of ${linkResults.length} sampled links could not be checked.`
          : `No broken responses found in a sample of ${checkedCount} internal links.`,
        unableToCheck > 0
          ? "Review the unresponsive destinations manually; this audit could not confirm their status."
          : undefined
      )
    );
  }

  findings.push(
    makeFinding(
      "seo-backlinks",
      "Backlink visibility",
      "info",
      "Links from other websites cannot be counted from this site's pages alone.",
      "Connect Google Search Console or a backlink index to measure referring sites and link quality."
    )
  );

  if (!serverSoftware) {
    findings.push(
      makeFinding(
        "server-software",
        "Public server version",
        "info",
        "No nginx, Apache, or PHP version was exposed in the homepage response.",
        "This is common and does not indicate whether the software is current."
      )
    );
  } else {
    const lifecycleStatus =
      serverSoftware.status === "current"
        ? "pass"
        : serverSoftware.status === "unsupported"
          ? "fail"
          : serverSoftware.status === "update-available"
            ? "warn"
            : "info";
    const summary =
      serverSoftware.status === "current"
        ? `${serverSoftware.product} ${serverSoftware.version} matches the latest version listed for its release series.`
        : serverSoftware.status === "update-available"
          ? `${serverSoftware.product} ${serverSoftware.version} is behind version ${serverSoftware.latestVersion} in its release series.`
          : serverSoftware.status === "unsupported"
            ? `${serverSoftware.product} ${serverSoftware.version} is in an end-of-life release series${serverSoftware.eolDate ? ` (support ended ${serverSoftware.eolDate})` : ""}.`
            : `${serverSoftware.product} ${serverSoftware.version} was detected, but its lifecycle status could not be confirmed.`;
    findings.push(
      makeFinding(
        "server-software",
        "Public server version",
        lifecycleStatus,
        summary,
        serverSoftware.status === "unsupported" ||
          serverSoftware.status === "update-available"
          ? "Ask your hosting provider or administrator to update the server software and confirm the application remains compatible."
          : serverSoftware.status === "unavailable"
            ? serverSoftware.note
            : undefined
      )
    );
  }

  const scoredFindings = findings.filter(
    (finding) =>
      finding.id.startsWith("seo-") &&
      finding.id !== "seo-backlinks" &&
      finding.status !== "info"
  );
  const score =
    scoredFindings.length === 0
      ? 0
      : Math.round(
          (scoredFindings.reduce(
            (total, finding) =>
              total +
              (finding.status === "pass"
                ? 100
                : finding.status === "warn"
                  ? 50
                  : 0),
            0
          ) /
            scoredFindings.length)
        );

  return {
    domain,
    checkedAt: new Date().toISOString(),
    pageUrl,
    pageTitle,
    metaDescription,
    canonicalUrl,
    seoScore: score,
    wordCount,
    headings: headingCounts,
    topTerms: extractTerms(visibleText),
    serverSoftware,
    links: {
      internalFound: links.internalFound,
      externalFound: links.externalCount,
      checked: checkedCount,
      sampled: linkResults.length,
      unableToCheck,
      broken,
    },
    findings,
  };
}
