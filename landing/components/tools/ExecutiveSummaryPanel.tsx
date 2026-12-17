"use client";

import { useEffect, useRef, useState } from "react";
import type { ExecutiveSummaryReport } from "@/lib/security-tools";
import {
  CopyTextButton,
  ToolkitSectionHeading,
} from "@/components/tools/ToolUiPrimitives";
import { trackEvent, trackReportExport, trackToolRun } from "@/lib/analytics";
import { CONTACT_EMAIL, SITE_DOMAIN, SITE_URL } from "@/lib/site-config";

export type SwitchableToolKey =
  | "domain"
  | "email"
  | "web"
  | "marketing"
  | "phishing"
  | "passphrase"
  | "office";

const AREA_BADGE: Record<
  "solid" | "attention" | "action",
  { label: string; className: string }
> = {
  solid: {
    label: "SOLID",
    className: "border-success/40 bg-success/10 text-success-text",
  },
  attention: {
    label: "NEEDS ATTENTION",
    className: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  },
  action: {
    label: "ACTION NEEDED",
    className: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  },
};

export function ExecutiveSummaryPanel({
  onSelectTool,
  onDomainSubmit,
}: {
  onSelectTool: (tool: SwitchableToolKey) => void;
  onDomainSubmit?: (domain: string) => void;
}) {
  const [domain, setDomain] = useState("");
  const [activeDomain, setActiveDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ExecutiveSummaryReport | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const scrollOnFetchRef = useRef(false);
  const scrollOnResultRef = useRef(false);

  // Email report state
  const [toEmail, setToEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailNotice, setEmailNotice] = useState<{
    kind: "sent" | "fallback" | "error";
    message: string;
    subject?: string;
    text?: string;
  } | null>(null);

  useEffect(() => {
    if (loading && scrollOnFetchRef.current) {
      scrollOnFetchRef.current = false;
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (!loading && report && scrollOnResultRef.current) {
      scrollOnResultRef.current = false;
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, report]);

  async function runSummary(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter your business domain (for example, northcountrysupply.com).");
      return;
    }

    onDomainSubmit?.(clean);
    scrollOnFetchRef.current = true;
    scrollOnResultRef.current = true;
    setActiveDomain(clean);
    setLoading(true);
    setError("");
    setEmailNotice(null);
    try {
      const res = await fetch("/api/tools/executive-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const data = (await res.json()) as ExecutiveSummaryReport & {
        error?: string;
      };
      if (!res.ok) {
        scrollOnResultRef.current = false;
        setReport(null);
        setError(data.error || "Could not run executive summary.");
        return;
      }
      setReport(data);
      trackToolRun("executive_summary", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
        score: data.overallScore,
        verdict: data.verdictLabel,
      });
    } catch {
      scrollOnResultRef.current = false;
      setError("Network error running executive summary. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function buildCopyText(r: ExecutiveSummaryReport): string {
    const lines = [
      `Process Zero (proc0) — Executive Security Summary`,
      `Domain: ${r.domain}`,
      `Overall Score: ${r.overallScore}/100 (${r.verdictLabel})`,
      ``,
      r.narrative,
      ``,
      ...(r.priorities.length > 0
        ? [
            `What to fix first:`,
            ...r.priorities.map(
              (p, i) =>
                `${i + 1}. [${p.severity.toUpperCase()}] ${p.area} — ${p.title}\n   Why it matters: ${p.plainMeaning}\n   Next step: ${p.nextStep}`
            ),
          ]
        : [`No urgent public issues found.`]),
      ``,
      `--- About Process Zero (${SITE_DOMAIN}) ---`,
      `Solo-operated Managed IT, cybersecurity readiness & web support for 5–50 seat SMBs along the I-81 corridor (Syracuse, Watertown & Fort Drum). Month-to-month terms starting at $95/user/mo ($350/mo floor).`,
      `Contact: Ethan Knowlton | ${CONTACT_EMAIL} | ${SITE_URL} | ${SITE_URL}/tools`,
    ];
    return lines.join("\n");
  }

  async function handleEmailReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report) return;

    setEmailSending(true);
    setEmailNotice(null);
    try {
      const res = await fetch("/api/tools/email-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: report.domain,
          toEmail: toEmail.trim(),
          recipientName: recipientName.trim() || undefined,
          website_url: honeypot,
        }),
      });

      const data = (await res.json()) as {
        delivered?: boolean;
        mode?: string;
        subject?: string;
        text?: string;
        error?: string;
        deliveryError?: string;
      };

      if (res.ok && data.delivered) {
        trackEvent("email_report", { status: "sent" });
        setEmailNotice({
          kind: "sent",
          message: `Executive report emailed to ${toEmail.trim()} (includes summary, Process Zero overview & contact details).`,
        });
        return;
      }

      if (data.mode === "prepared" && data.subject && data.text) {
        trackEvent("email_report", { status: "fallback" });
        setEmailNotice({
          kind: "fallback",
          message:
            data.deliveryError ||
            "Automated sending is unavailable right now—use the pre-filled email button below.",
          subject: data.subject,
          text: data.text,
        });
        return;
      }

      trackEvent("email_report", { status: "error" });
      setEmailNotice({
        kind: "error",
        message: data.error || "Could not send report email.",
      });
    } catch {
      trackEvent("email_report", { status: "error" });
      setEmailNotice({
        kind: "error",
        message: "Network error sending report email. Please try again.",
      });
    } finally {
      setEmailSending(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Input card */}
      <div className="border border-hair bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <ToolkitSectionHeading
              eyebrow="Executive Summary // All Public Checks in One View"
              title="Get a plain-English security summary of your business."
            >
              Runs our Domain Ownership, Email Spoofing, and Website SSL/Header
              checks together—then explains what&apos;s working and what to fix
              first without technical jargon.
            </ToolkitSectionHeading>
          </div>
          <button
            type="button"
            onClick={() => {
              setDomain(SITE_DOMAIN);
              void runSummary(SITE_DOMAIN);
            }}
            disabled={loading}
            className="self-start border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent disabled:opacity-50 cursor-pointer shrink-0"
          >
            Sample: {SITE_DOMAIN} →
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSummary(domain);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="exec-domain-input" className="sr-only">
            Business domain
          </label>
          <input
            id="exec-domain-input"
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="yourbusiness.com"
            className="flex-1 border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? "Running All Checks..." : "Run Executive Summary"}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 border border-rose-400/50 bg-paper px-4 py-3 text-sm text-rose-300"
          >
            <span className="font-mono text-xs font-semibold mr-2">[ERR]</span>
            {error}
          </div>
        )}
      </div>

      {/* Results & Fetching Status */}
      {(loading || report) && (
        <div ref={resultsRef} className="scroll-mt-24 space-y-6">
          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="border border-accent/40 bg-surface p-6 sm:p-8"
            >
              <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                Running Public Checks...
              </p>
              <p className="mt-2 font-display text-lg font-bold text-ink">
                Inspecting domain ownership, email spoofing protection, and website SSL for{" "}
                <span className="font-mono text-accent-text">{activeDomain}</span>
              </p>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Fetching live RDAP, DNS, and HTTPS records—results will appear here in a moment.
              </p>
            </div>
          )}

          {report && (
            <div className="space-y-6">
              {/* Plain-English Verdict */}
          <div className="border border-hair bg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-4 border-b border-hair pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xl font-semibold text-ink">
                    {report.domain}
                  </span>
                  <span
                    className={`border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                      report.verdictLabel === "Strong Foundation"
                        ? "border-success/40 bg-success/10 text-success-text"
                        : report.verdictLabel === "Needs a Few Fixes"
                          ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                          : "border-rose-400/40 bg-rose-400/10 text-rose-300"
                    }`}
                  >
                    {report.verdictLabel}
                  </span>
                </div>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-secondary">
                  {report.narrative}
                </p>
              </div>

              <div className="flex items-baseline gap-2 border border-hair bg-paper px-5 py-3 shrink-0 self-start">
                <span className="font-mono text-xs uppercase text-mute">
                  Score
                </span>
                <span className="font-mono text-3xl font-semibold text-accent-text">
                  {report.overallScore}
                </span>
                <span className="font-mono text-xs text-mute">/ 100</span>
              </div>
            </div>

            {/* 3 Area Snapshots */}
            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              {report.areas.map((area) => {
                const badge = AREA_BADGE[area.status];
                return (
                  <div
                    key={area.key}
                    className="flex flex-col justify-between border border-hair bg-paper p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-ink">
                          {area.label}
                        </span>
                        <span
                          className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-sm font-bold text-ink">
                        {area.headline}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                        {area.plainNote}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTool(area.key)}
                      className="mt-4 self-start font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent cursor-pointer"
                    >
                      Open detailed {area.key} tool →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* What to Fix First (Simple Terms) */}
          <div className="border border-hair bg-surface p-6 sm:p-8">
            <h3 className="font-display text-xl font-bold text-ink">
              What to fix first (in plain English)
            </h3>
            {report.priorities.length === 0 ? (
              <div className="mt-4 border border-success/40 bg-success/10 p-4 text-sm text-success-text">
                No urgent issues or warnings showed up across your public
                domain, email, or website checks.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-hair border border-hair bg-paper">
                {report.priorities.map((item, idx) => (
                  <div key={item.id} className="p-4 sm:p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs text-mute">
                          0{idx + 1}
                        </span>
                        <span
                          className={`border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            item.severity === "urgent"
                              ? "border-rose-400/40 bg-rose-400/10 text-rose-300"
                              : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                          }`}
                        >
                          {item.severity}
                        </span>
                        <span className="font-display text-base font-semibold text-ink">
                          {item.area}: {item.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectTool(item.toolKey)}
                        className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent cursor-pointer"
                      >
                        Inspect in {item.toolKey} tool →
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      <strong className="font-medium text-ink">
                        Why it matters:
                      </strong>{" "}
                      {item.plainMeaning}
                    </p>
                    <p className="text-sm leading-relaxed text-ink">
                      <strong className="font-mono text-xs text-accent-text mr-1.5">
                        NEXT STEP →
                      </strong>
                      {item.nextStep}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {report.highlights.length > 0 && (
              <div className="mt-6 border-t border-hair pt-5">
                <p className="font-mono text-xs uppercase tracking-wider text-success-text">
                  Already Working Well
                </p>
                <ul className="mt-2.5 grid gap-2 sm:grid-cols-2 text-xs text-ink-secondary">
                  {report.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="font-mono text-success-text">✓</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hair pt-5 print:hidden">
              <div className="flex flex-wrap gap-3">
                <CopyTextButton
                  text={buildCopyText(report)}
                  label="Copy Executive Summary"
                  onCopy={() => trackReportExport("executive_summary", "copy")}
                />
                <button
                  type="button"
                  onClick={() => {
                    trackReportExport("executive_summary", "print_pdf");
                    window.print();
                  }}
                  className="border border-hair bg-paper px-3 py-1.5 font-mono text-xs text-ink hover:border-mute cursor-pointer"
                >
                  Print / Save PDF
                </button>
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                  `[proc0 Summary] ${report.domain} (${report.overallScore}/100)`
                )}&body=${encodeURIComponent(buildCopyText(report))}`}
                onClick={() =>
                  trackEvent("contact_fallback_action", {
                    action: "mailto",
                    source: "executive_summary",
                  })
                }
                className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2 text-xs font-semibold text-accent-text transition-colors hover:border-accent"
              >
                Ask Ethan About These Results →
              </a>
            </div>
          </div>

          {/* Email This Executive Report */}
          <div className="border border-hair bg-surface p-6 sm:p-8 print:hidden">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
              Share or Save // Email This Report
            </p>
            <h3 className="mt-2 font-display text-xl font-bold text-ink">
              Send the Executive Summary to an email address.
            </h3>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Send a clean copy to yourself, your office manager, or a
              compliance reviewer. The email includes the full plain-English summary
              plus an overview of Process Zero (
              <code className="font-mono text-accent-text">{SITE_DOMAIN}</code>
              ) and direct contact details.
            </p>

            <form
              onSubmit={(e) => void handleEmailReport(e)}
              className="mt-5 grid gap-3 sm:grid-cols-12"
            >
              {/* Honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="email-report-hp">Website URL</label>
                <input
                  id="email-report-hp"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="report-to-email"
                  className="block font-mono text-[11px] uppercase text-mute"
                >
                  Send report to email
                </label>
                <input
                  id="report-to-email"
                  type="email"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="owner@yourbusiness.com"
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2.5 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="report-recipient-name"
                  className="block font-mono text-[11px] uppercase text-mute"
                >
                  Recipient name (optional)
                </label>
                <input
                  id="report-recipient-name"
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Alex"
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={emailSending}
                  className="w-full bg-accent px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer"
                >
                  {emailSending ? "Sending..." : "Email Report"}
                </button>
              </div>
            </form>

            {emailNotice && (
              <div
                className={`mt-4 border p-4 text-sm ${
                  emailNotice.kind === "sent"
                    ? "border-success/50 bg-success/10 text-success-text"
                    : emailNotice.kind === "fallback"
                      ? "border-amber-400/50 bg-paper text-ink-secondary"
                      : "border-rose-400/50 bg-paper text-rose-300"
                }`}
              >
                <p>
                  <span className="font-mono text-xs font-semibold mr-2">
                    {emailNotice.kind === "sent"
                      ? "[OK]"
                      : emailNotice.kind === "fallback"
                        ? "[INFO]"
                        : "[ERR]"}
                  </span>
                  {emailNotice.message}
                </p>

                {emailNotice.kind === "fallback" &&
                  emailNotice.subject &&
                  emailNotice.text && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      <a
                        href={`mailto:${encodeURIComponent(
                          toEmail.trim()
                        )}?subject=${encodeURIComponent(
                          emailNotice.subject
                        )}&body=${encodeURIComponent(emailNotice.text)}`}
                        className="inline-flex items-center justify-center bg-accent px-4 py-2 text-xs font-semibold text-paper hover:bg-accent-text"
                      >
                        Open Pre-Filled Email App →
                      </a>
                      <CopyTextButton
                        text={emailNotice.text}
                        label="Copy Full Email Text"
                      />
                    </div>
                  )}
              </div>
            )}
          </div>
            </div>
          )}
        </div>
      )}

      {/* Reminder of internal / browser-local tools */}
      <div className="border border-hair bg-surface p-5 sm:p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-mute">
          What a Public Scan Can&apos;t See
        </p>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Public domain checks can&apos;t inspect suspicious links in your
          inbox, weak Wi-Fi passwords, MFA status, or your local office router.
          Use the other free tools right here whenever you need them:
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTool("phishing")}
            className="border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent cursor-pointer"
          >
            Check a Suspicious Link / Email Header →
          </button>
          <button
            type="button"
            onClick={() => onSelectTool("passphrase")}
            className="border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent cursor-pointer"
          >
            Generate Admin / Wi-Fi Passphrases →
          </button>
          <button
            type="button"
            onClick={() => onSelectTool("office")}
            className="border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent cursor-pointer"
          >
            Office Scorecard &amp; LAN Audit Script →
          </button>
        </div>
      </div>
    </div>
  );
}
