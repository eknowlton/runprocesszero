const DEFAULT_GA_MEASUREMENT_ID = "G-55WRF7RPTL";

const rawGaId = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || DEFAULT_GA_MEASUREMENT_ID
).trim();

/**
 * Validated Google Analytics 4 Measurement ID.
 * Falls back to the configured site ID if no valid override is provided.
 */
export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]+$/i.test(rawGaId)
  ? rawGaId
  : DEFAULT_GA_MEASUREMENT_ID;

export type AnalyticsParamValue = string | number | boolean | undefined;
export type AnalyticsEventParams = Record<string, AnalyticsParamValue>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let isConfigured = false;

/**
 * Ensures window.dataLayer, window.gtag, and the initial GA4 config command
 * are queued once before any page_view or custom events are sent.
 */
export function ensureGtagConfigured(): boolean {
  if (typeof window === "undefined" || !GA_MEASUREMENT_ID) {
    return false;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      // gtag.js expects an Arguments object in dataLayer entries.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }

  if (!isConfigured) {
    isConfigured = true;
    const isDev = process.env.NODE_ENV !== "production";
    const hasDebugParam =
      new URLSearchParams(window.location.search).get("ga_debug") === "1";

    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, {
      send_page_view: false,
      ...(isDev || hasDebugParam ? { debug_mode: true } : {}),
    });
  }

  return true;
}

function cleanParams(
  params?: AnalyticsEventParams
): Record<string, string | number | boolean> | undefined {
  if (!params) return undefined;
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/**
 * Send a GA4 page_view event for initial loads, SPA navigations, and query-tab views.
 * Never logs user-entered PII.
 */
export function trackPageView(pagePath: string): void {
  if (!ensureGtagConfigured() || typeof window.gtag !== "function") {
    return;
  }
  window.gtag("event", "page_view", {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: document.title,
  });
}

/**
 * Send a custom or recommended GA4 event safely.
 * No-ops on the server or when GA is not configured.
 */
export function trackEvent(
  eventName: string,
  params?: AnalyticsEventParams
): void {
  if (!ensureGtagConfigured() || typeof window.gtag !== "function") {
    return;
  }
  const cleaned = cleanParams(params);
  if (cleaned) {
    window.gtag("event", eventName, cleaned);
  } else {
    window.gtag("event", eventName);
  }
}

export function trackToolRun(
  toolName: string,
  options?: {
    isSample?: boolean;
    score?: number;
    grade?: string;
    verdict?: string;
  }
): void {
  trackEvent("tool_run", {
    tool_name: toolName,
    is_sample: options?.isSample ?? false,
    score: options?.score,
    grade: options?.grade,
    verdict: options?.verdict,
  });
}

export function trackReportExport(
  toolName: string,
  format: "copy" | "json" | "print_pdf"
): void {
  trackEvent("export_report", {
    tool_name: toolName,
    export_format: format,
  });
}
