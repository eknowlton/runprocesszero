"use client";

import Link from "next/link";
import { useState } from "react";
import type { MarketingAuditReport } from "@/lib/marketing-audit";
import { SITE_DOMAIN } from "@/lib/site-config";
import { trackToolRun } from "@/lib/analytics";
import { FindingList } from "@/components/tools/ToolUiPrimitives";

export function MarketingAuditPanel() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<MarketingAuditReport | null>(null);

  async function runAudit(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter a website domain (for example, yourbusiness.com).");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/tools/marketing-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const data = (await response.json()) as MarketingAuditReport & {
        error?: string;
      };
      if (!response.ok) {
        setReport(null);
        setError(data.error ?? "Could not audit website.");
        return;
      }
      setReport(data);
      trackToolRun("marketing_audit", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
        score: data.seoScore,
      });
    } catch {
      setError("Network error while checking website marketing signals.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border border-hair bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
              Website Growth Audit // Search · Content · Links
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              Find practical ways to make your website work harder.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Review on-page SEO basics, the terms used most on your homepage,
              mobile hints, and a small sample of internal links. This is a
              quick opportunity scan—not a search ranking or traffic report.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDomain(SITE_DOMAIN);
              void runAudit(SITE_DOMAIN);
            }}
            disabled={loading}
            className="self-start border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent disabled:opacity-50 cursor-pointer shrink-0"
          >
            Sample: {SITE_DOMAIN} →
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void runAudit(domain);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="marketing-audit-domain" className="sr-only">
            Website domain
          </label>
          <input
            id="marketing-audit-domain"
            type="text"
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder="https://yourbusiness.com"
            className="flex-1 border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? "Reviewing homepage & links..." : "Run Growth Audit"}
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

      {report && (
        <div className="space-y-5">
          <section className="grid gap-4 border border-hair bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="block font-mono text-[11px] uppercase text-mute">
                On-page SEO snapshot
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-ink">
                {report.seoScore}/100
              </span>
            </div>
            <div>
              <span className="block font-mono text-[11px] uppercase text-mute">
                Homepage content
              </span>
              <span className="mt-1 block font-mono text-sm text-ink">
                {report.wordCount.toLocaleString()} words · {report.headings.h1} H1 /{" "}
                {report.headings.h2} H2
              </span>
            </div>
            <div>
              <span className="block font-mono text-[11px] uppercase text-mute">
                Internal links checked
              </span>
              <span className="mt-1 block font-mono text-sm text-ink">
                {report.links.checked}/{report.links.sampled} checked ·{" "}
                {report.links.broken.length} errors
              </span>
            </div>
            <div className="min-w-0">
              <span className="block font-mono text-[11px] uppercase text-mute">
                Page reviewed
              </span>
              <a
                href={report.pageUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block truncate font-mono text-sm text-accent-text underline"
              >
                {report.pageUrl}
              </a>
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="border border-hair bg-surface p-5">
              <h3 className="font-display text-lg font-bold text-ink">
                Search preview basics
              </h3>
              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="font-mono text-[11px] uppercase text-mute">
                    Title
                  </dt>
                  <dd className="mt-1 text-ink-secondary">
                    {report.pageTitle ?? "Not found"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase text-mute">
                    Description
                  </dt>
                  <dd className="mt-1 text-ink-secondary">
                    {report.metaDescription ?? "Not found"}
                  </dd>
                </div>
                {report.canonicalUrl && (
                  <div>
                    <dt className="font-mono text-[11px] uppercase text-mute">
                      Canonical URL
                    </dt>
                    <dd className="mt-1 break-all text-ink-secondary">
                      {report.canonicalUrl}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="border border-hair bg-surface p-5">
              <h3 className="font-display text-lg font-bold text-ink">
                Most-used page terms
              </h3>
              <p className="mt-1 text-xs text-mute">
                Word counts from homepage text—not Google search keywords or search volume.
              </p>
              {report.topTerms.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {report.topTerms.map(({ term, count }) => (
                    <li
                      key={term}
                      className="border border-hair bg-paper px-2.5 py-1 font-mono text-xs text-ink-secondary"
                    >
                      {term} <span className="text-mute">×{count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-mute">
                  No readable homepage text was detected.
                </p>
              )}
            </div>
          </section>

          <section className="border border-hair bg-surface p-5">
            <h3 className="font-display text-lg font-bold text-ink">
              Public server software check
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-mute">
              Checks only version details the website chooses to expose, against
              public release-lifecycle data. It does not test for vulnerabilities
              or assess hidden software.
            </p>
            {report.serverSoftware ? (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink-secondary">
                  {report.serverSoftware.product} {report.serverSoftware.version}
                  {report.serverSoftware.latestVersion &&
                    ` · latest in this series: ${report.serverSoftware.latestVersion}`}
                  {report.serverSoftware.note && ` · ${report.serverSoftware.note}`}
                </p>
                <a
                  href={report.serverSoftware.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-mono text-xs text-accent-text underline"
                >
                  Lifecycle data source →
                </a>
              </div>
            ) : (
              <p className="mt-3 text-sm text-mute">
                No nginx, Apache, or PHP version was disclosed in the response.
              </p>
            )}
          </section>

          <div className="border border-hair bg-surface p-5">
            <h3 className="mb-3 font-display text-lg font-bold text-ink">
              SEO and link opportunities
            </h3>
            <FindingList findings={report.findings} />
            <p className="mt-4 text-xs leading-relaxed text-mute">
              Backlinks from other sites require search-console or third-party
              index data. {report.links.internalFound} internal links were found and{" "}
              {report.links.sampled} were sampled;
              external links found on this page: {report.links.externalFound}.
            </p>
          </div>

          <div className="flex flex-col gap-3 border border-accent/30 bg-accent/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                Want a site built to turn visits into customers?
              </h3>
              <p className="mt-1 text-sm text-ink-secondary">
                We can help prioritize a redesign, local search improvements, and a clearer path to contact.
              </p>
            </div>
            <Link
              href="/#contact"
              className="shrink-0 bg-accent px-4 py-2.5 text-center text-sm font-semibold text-paper hover:bg-accent-text"
            >
              Book a website review →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
