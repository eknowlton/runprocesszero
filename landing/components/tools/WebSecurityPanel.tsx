"use client";

import { useState } from "react";
import type { WebVerifyReport } from "@/lib/security-tools";
import { FindingList } from "@/components/tools/ToolUiPrimitives";
import { trackToolRun } from "@/lib/analytics";
import { SITE_DOMAIN } from "@/lib/site-config";

export function WebSecurityPanel() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<WebVerifyReport | null>(null);

  async function runWebCheck(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter a website domain (for example, northcountrysupply.com).");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/web-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const data = (await res.json()) as WebVerifyReport & { error?: string };
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not inspect website.");
        return;
      }
      setReport(data);
      trackToolRun("web_security", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
        grade: data.headerGrade,
      });
    } catch {
      setError("Network error inspecting website SSL and headers.");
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
              Website Security Inspector // SSL · HTTPS · Browser Headers
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              Check your SSL certificate, HTTPS redirect &amp; security headers.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Tests TLS protocol version, certificate expiry date, HTTP-to-HTTPS
              redirects, and browser hardening headers (HSTS, CSP, X-Frame-Options,
              nosniff, Referrer-Policy).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDomain(SITE_DOMAIN);
              void runWebCheck(SITE_DOMAIN);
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
            void runWebCheck(domain);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="web-verify-input" className="sr-only">
            Website domain
          </label>
          <input
            id="web-verify-input"
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="https://yourbusiness.com"
            className="flex-1 border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? "Checking SSL & Headers..." : "Inspect Website"}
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
          <div className="grid gap-4 border border-hair bg-surface p-5 sm:grid-cols-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                Host Tested
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold text-ink">
                {report.webHost}
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                HTTPS / TLS Trust
              </span>
              <span
                className={`mt-1 block font-mono text-sm font-semibold ${
                  report.tlsProtocol ? "text-success-text" : "text-rose-300"
                }`}
              >
                {report.tlsProtocol ?? "Untrusted / Unreachable"}
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                Headers Active
              </span>
              <span className="mt-1 block font-mono text-sm text-ink">
                {report.headers.filter((h) => h.present).length} /{" "}
                {report.headers.length} hardened
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                Security Header Grade
              </span>
              <span
                className={`mt-1 block font-mono text-2xl font-bold ${
                  report.headerGrade === "A" || report.headerGrade === "B"
                    ? "text-success-text"
                    : report.headerGrade === "C"
                      ? "text-amber-300"
                      : "text-rose-300"
                }`}
              >
                {report.headerGrade}
              </span>
            </div>
          </div>

          {/* Header matrix */}
          <div className="border border-hair bg-surface p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-mute">
              Browser Security Headers Matrix
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {report.headers.map((h) => (
                <div
                  key={h.name}
                  className="flex items-center justify-between border border-hair bg-paper px-3 py-2 text-xs font-mono"
                >
                  <span className="text-ink-secondary">{h.name}</span>
                  <span
                    className={
                      h.present ? "text-success-text font-semibold" : "text-amber-300"
                    }
                  >
                    {h.present ? "SET" : "MISSING"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <FindingList findings={report.findings} />
        </div>
      )}
    </div>
  );
}
