"use client";

import { useState } from "react";
import type { DomainVerifyReport } from "@/lib/security-tools";
import { FindingList } from "@/components/tools/ToolUiPrimitives";
import { trackToolRun } from "@/lib/analytics";
import { SITE_DOMAIN } from "@/lib/site-config";

export function DomainVerifyPanel() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<DomainVerifyReport | null>(null);

  async function runVerify(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter a business domain (for example, northcountrysupply.com).");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/domain-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const data = (await res.json()) as DomainVerifyReport & { error?: string };
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not verify domain.");
        return;
      }
      setReport(data);
      trackToolRun("domain_verify", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
      });
    } catch {
      setError("Network error while verifying domain.");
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
              Domain Security Verification // RDAP + DNS Perimeter
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              Verify who holds your domain, lock status &amp; DNS exposure.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Checks official RDAP registry data for registrar name, expiration
              date, transfer lock (<code className="font-mono text-accent-text">clientTransferProhibited</code>),
              DNSSEC, nameserver redundancy, CAA SSL locks, and exposed remote-access
              subdomains.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDomain(SITE_DOMAIN);
              void runVerify(SITE_DOMAIN);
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
            void runVerify(domain);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="dom-verify-input" className="sr-only">
            Domain name
          </label>
          <input
            id="dom-verify-input"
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
            {loading ? "Verifying RDAP & DNS..." : "Verify Domain"}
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
                Registrar
              </span>
              <span className="mt-1 block text-sm font-semibold text-ink">
                {report.registrar}
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                Expires
              </span>
              <span className="mt-1 block font-mono text-sm text-ink">
                {typeof report.daysUntilExpiry === "number"
                  ? `${report.daysUntilExpiry} days (${report.expirationDate?.slice(0, 10)})`
                  : "Not listed in RDAP"}
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                Transfer Lock
              </span>
              <span
                className={`mt-1 block font-mono text-sm font-semibold ${
                  report.transferLocked ? "text-success-text" : "text-amber-300"
                }`}
              >
                {report.transferLocked ? "LOCKED" : "NOT CONFIRMED"}
              </span>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-mute block">
                DNSSEC
              </span>
              <span className="mt-1 block font-mono text-sm text-ink">
                {report.dnssecSigned ? "Signed" : "Unsigned"}
              </span>
            </div>
          </div>

          <FindingList findings={report.findings} />
        </div>
      )}
    </div>
  );
}
