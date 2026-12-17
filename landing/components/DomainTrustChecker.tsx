"use client";

import { useState } from "react";
import type { CheckStatus, DomainTrustReport } from "@/lib/domain-check";
import { useCheckupContext } from "@/components/CheckupContext";
import { trackEvent, trackReportExport, trackToolRun } from "@/lib/analytics";
import { SITE_DOMAIN } from "@/lib/site-config";

const STATUS_BADGE: Record<
  CheckStatus,
  { tag: string; className: string }
> = {
  pass: {
    tag: "[PASS]",
    className: "border-success/40 bg-success/10 text-success-text",
  },
  warn: {
    tag: "[WARN]",
    className: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  },
  fail: {
    tag: "[RISK]",
    className: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  },
  info: {
    tag: "[INFO]",
    className: "border-accent/40 bg-accent/10 text-accent-text",
  },
};

export function DomainTrustChecker({
  eyebrow = "Live Pre-Checkup // Zero Sales Call Required",
  heading = "Test your business domain in 5 seconds.",
  subheading = `Before you trust an IT firm with your office, run a real public DNS and HTTPS check on your own domain—or test ${SITE_DOMAIN} first to verify we practice what we preach.`,
}: {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
}) {
  const [domainInput, setDomainInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<DomainTrustReport | null>(null);
  const [showEvidence, setShowEvidence] = useState(false);
  const checkupCtx = useCheckupContext();

  async function runCheck(targetDomain: string) {
    const trimmed = targetDomain.trim();
    if (!trimmed) {
      setError("Enter a domain name like yourcompany.com.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/domain-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: trimmed }),
      });
      const data = (await res.json()) as DomainTrustReport & { error?: string };
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not inspect that domain.");
        return;
      }
      setReport(data);
      trackToolRun("domain_trust_check", {
        isSample: trimmed.toLowerCase() === SITE_DOMAIN.toLowerCase(),
        score: data.score,
        verdict: data.readinessLabel,
      });
    } catch {
      setError("Network error running live domain check. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void runCheck(domainInput);
  }

  return (
    <div className="border border-hair bg-surface p-5 sm:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
            {eyebrow}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {heading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {subheading}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDomainInput(SITE_DOMAIN);
            void runCheck(SITE_DOMAIN);
          }}
          disabled={loading}
          className="self-start border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text transition-colors hover:border-accent disabled:opacity-50 cursor-pointer shrink-0"
        >
          Test {SITE_DOMAIN} first →
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 flex flex-col gap-3 sm:flex-row"
      >
        <label htmlFor="domain-check-input" className="sr-only">
          Company domain or work email
        </label>
        <input
          id="domain-check-input"
          type="text"
          value={domainInput}
          onChange={(e) => setDomainInput(e.target.value)}
          placeholder="Enter your business domain (e.g., northcountrysupply.com)"
          className="flex-1 border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer shrink-0"
        >
          {loading ? "Checking DNS & SSL..." : "Run Live Check"}
        </button>
      </form>

      <p className="mt-2.5 font-mono text-[11px] text-mute">
        Checks public DNS (SPF, DMARC, MX, nameservers) and HTTPS/HSTS live. Read-only, never stored or shared.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 border border-rose-400/50 bg-paper px-4 py-3 text-sm text-rose-300"
        >
          <span className="font-mono text-xs font-semibold mr-2">[ERR]</span>
          {error}
        </div>
      )}

      {report && (
        <div className="mt-6 border border-hair bg-paper p-5 sm:p-6">
          <div className="flex flex-col gap-4 border-b border-hair pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-lg font-semibold text-ink">
                  {report.domain}
                </span>
                <span
                  className={`border px-2 py-0.5 font-mono text-xs font-semibold ${
                    report.score >= 85
                      ? "border-success/50 bg-success/10 text-success-text"
                      : report.score >= 55
                        ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
                        : "border-rose-400/50 bg-rose-400/10 text-rose-300"
                  }`}
                >
                  {report.readinessLabel}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-ink-secondary">{report.summary}</p>
            </div>

            <div className="flex items-baseline gap-2 shrink-0 border border-hair bg-surface px-4 py-2.5">
              <span className="font-mono text-xs text-mute uppercase">
                Public Score
              </span>
              <span className="font-mono text-2xl font-semibold text-accent-text">
                {report.score}
              </span>
              <span className="font-mono text-xs text-mute">/ 100</span>
            </div>
          </div>

          <div className="mt-5 divide-y divide-hair border border-hair bg-surface">
            {report.checks.map((item) => {
              const badge = STATUS_BADGE[item.status];
              return (
                <div key={item.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`border px-2 py-0.5 font-mono text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.tag}
                      </span>
                      <span className="font-display text-base font-semibold text-ink">
                        {item.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-accent-text">
                      {item.pillar}
                    </span>
                  </div>

                  <p className="mt-2 text-sm font-medium text-ink">
                    {item.headline}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                    {item.plainEnglish}
                  </p>
                  <p className="mt-2 font-mono text-xs text-mute">
                    Compliance note: {item.complianceImpact}
                  </p>

                  {showEvidence && (
                    <pre className="mt-3 overflow-x-auto border border-hair bg-paper px-3 py-2 font-mono text-xs text-ink-secondary">
                      {item.evidence}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              {checkupCtx && (
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("attach_diagnostics", {
                      source: "domain_trust_check",
                      score: report.score,
                    });
                    checkupCtx.attachDomainReport(report);
                  }}
                  className="inline-flex items-center justify-center bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-text cursor-pointer"
                >
                  Send These Findings to Init Checkup →
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  trackReportExport("domain_trust_check", "print_pdf");
                  window.print();
                }}
                className="inline-flex items-center justify-center border border-hair bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-mute cursor-pointer"
              >
                Print / Save PDF
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowEvidence((prev) => !prev)}
              className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text cursor-pointer"
            >
              {showEvidence ? "Hide raw DNS/TLS records" : "Inspect raw DNS/TLS records"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
