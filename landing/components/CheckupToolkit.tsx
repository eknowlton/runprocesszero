"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CheckItem, CheckPillar, CheckStatus, CheckupReport } from "@/lib/checkup";
import { CheckupProvider } from "@/components/CheckupContext";
import { ReadinessChecklist } from "@/components/ReadinessChecklist";
import {
  ExecutiveSummaryPanel,
  type SwitchableToolKey,
} from "@/components/tools/ExecutiveSummaryPanel";
import { ToolkitSectionHeading } from "@/components/tools/ToolUiPrimitives";
import { trackEvent, trackReportExport, trackToolRun } from "@/lib/analytics";
import { CONTACT_EMAIL, SITE_DOMAIN } from "@/lib/site-config";

type ActiveTab = "web" | "lan-cli" | "internal";

const STATUS_STYLE: Record<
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
    tag: "[FAIL]",
    className: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  },
  info: {
    tag: "[INFO]",
    className: "border-accent/40 bg-accent/10 text-accent-text",
  },
};

const PILLAR_LABELS: Record<CheckPillar, { code: string; name: string }> = {
  sec: { code: "proc0/sec", name: "Email & Domain Security" },
  net: { code: "proc0/net", name: "DNS & Perimeter Exposure" },
  sys: { code: "proc0/sys", name: "Website, SSL & Security Headers" },
};

export function CheckupToolkit() {
  const router = useRouter();
  const [tab, setTab] = useState<ActiveTab>("web");
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<CheckupReport | null>(null);
  const [copied, setCopied] = useState(false);

  async function runDeepCheck(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter a domain name like northcountrysupply.com.");
      return;
    }

    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const res = await fetch("/api/checkup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const data = (await res.json()) as CheckupReport & { error?: string };
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not complete checkup for that domain.");
        return;
      }
      setReport(data);
      trackToolRun("deep_checkup", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
        score: data.score,
      });
    } catch {
      setError("Network error running deep checkup. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void runDeepCheck(domain);
  }

  function buildPlainSummary(r: CheckupReport): string {
    const lines = [
      `Process Zero (proc0) — Deep Website, Email & DNS Checkup`,
      `Domain: ${r.domain}`,
      `Score: ${r.score}/100 (${r.counts.pass} pass, ${r.counts.warn} warn, ${r.counts.fail} fail)`,
      `Mail Provider: ${r.mailProvider}`,
      `Nameservers: ${r.nameservers.join(", ") || "None detected"}`,
      ``,
      ...r.checks.map(
        (c) =>
          `[${c.status.toUpperCase()}] (${PILLAR_LABELS[c.pillar].code}) ${c.label}: ${c.summary}${
            c.recommendation ? `\n  -> Fix: ${c.recommendation}` : ""
          }`
      ),
    ];
    return lines.join("\n");
  }

  async function copySummary() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(buildPlainSummary(report));
      setCopied(true);
      trackReportExport("deep_checkup", "copy");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function downloadJson() {
    if (!report) return;
    trackReportExport("deep_checkup", "json");
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `proc0-checkup-${report.domain}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const groupedChecks: Record<CheckPillar, CheckItem[]> = {
    sec: report?.checks.filter((c) => c.pillar === "sec") ?? [],
    net: report?.checks.filter((c) => c.pillar === "net") ?? [],
    sys: report?.checks.filter((c) => c.pillar === "sys") ?? [],
  };

  return (
    <div className="space-y-8">
      <section className="border border-accent/40 bg-accent/5 p-3 sm:p-5">
        <p className="mb-3 inline-flex border border-accent/30 bg-accent/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-accent-text">
          Step 01 // Start Here
        </p>
        <ExecutiveSummaryPanel
          onSelectTool={(tool: SwitchableToolKey) =>
            router.push(`/tools?tool=${tool}`)
          }
          onDomainSubmit={setDomain}
        />
      </section>

      <section className="border-l-4 border-accent bg-surface px-5 py-5 sm:px-7">
        <ToolkitSectionHeading
          eyebrow="Step 02 // Deeper Checkup"
          title="Dig deeper into public and office readiness."
        >
          Use the same domain for a more detailed DNS, email, website, and
          perimeter inspection, or review internal M365, backup, and office
          network readiness.
        </ToolkitSectionHeading>
      </section>

      {/* Mode selector */}
      <div className="grid gap-2 border border-hair bg-surface p-2 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            trackEvent("checkup_tab_switch", { tab: "web" });
            setTab("web");
          }}
          className={`px-4 py-3 text-left transition-colors cursor-pointer ${
            tab === "web"
              ? "bg-accent text-paper"
              : "bg-paper text-ink-secondary hover:text-ink"
          }`}
        >
          <span className="block font-mono text-[11px] uppercase tracking-wider opacity-80">
            Tool 01 // Online
          </span>
          <span className="mt-0.5 block font-display text-sm font-bold">
            Email, Website &amp; DNS Scan
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            trackEvent("checkup_tab_switch", { tab: "lan-cli" });
            setTab("lan-cli");
          }}
          className={`px-4 py-3 text-left transition-colors cursor-pointer ${
            tab === "lan-cli"
              ? "bg-accent text-paper"
              : "bg-paper text-ink-secondary hover:text-ink"
          }`}
        >
          <span className="block font-mono text-[11px] uppercase tracking-wider opacity-80">
            Tool 02 // Run on Office LAN
          </span>
          <span className="mt-0.5 block font-display text-sm font-bold">
            Local Network &amp; PC Audit CLI
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            trackEvent("checkup_tab_switch", { tab: "internal" });
            setTab("internal");
          }}
          className={`px-4 py-3 text-left transition-colors cursor-pointer ${
            tab === "internal"
              ? "bg-accent text-paper"
              : "bg-paper text-ink-secondary hover:text-ink"
          }`}
        >
          <span className="block font-mono text-[11px] uppercase tracking-wider opacity-80">
            Tool 03 // Everything Else
          </span>
          <span className="mt-0.5 block font-display text-sm font-bold">
            M365, Backups &amp; Wi-Fi Scorecard
          </span>
        </button>
      </div>

      {/* Tab 1: Deep Web, Email & DNS Scan */}
      {tab === "web" && (
        <div className="space-y-6">
          <div className="border border-hair bg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <ToolkitSectionHeading
                  eyebrow="Deep Public Inspection // Email, TLS, Headers &amp; Perimeter"
                  title="Check everything visible from the outside."
                >
                  Tests MX, SPF, DMARC, common DKIM selectors, MTA-STS, DNS
                  nameserver redundancy, CAA locks, passive remote-access
                  hostnames (<code className="font-mono text-accent-text">vpn/rdp/ftp</code>),
                  SSL certificate expiration, HTTPS redirects, and browser
                  security headers.
                </ToolkitSectionHeading>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDomain(SITE_DOMAIN);
                  void runDeepCheck(SITE_DOMAIN);
                }}
                disabled={loading}
                className="self-start border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent disabled:opacity-50 cursor-pointer shrink-0"
              >
                Sample: {SITE_DOMAIN} →
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-6 flex flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="deep-domain-input" className="sr-only">
                Business domain name
              </label>
              <input
                id="deep-domain-input"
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
                {loading ? "Inspecting Domain..." : "Run Deep Checkup"}
              </button>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-5 border border-rose-400/50 bg-paper px-4 py-3 text-sm text-rose-300"
              >
                <span className="font-mono text-xs font-semibold mr-2">
                  [ERR]
                </span>
                {error}
              </div>
            )}
          </div>

          {report && (
            <div className="space-y-6">
              {/* Summary Bar */}
              <div className="grid gap-4 border border-hair bg-surface p-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5">
                  <p className="font-mono text-xs uppercase tracking-wider text-mute">
                    Target Domain
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-ink">
                    {report.domain}
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-secondary">
                    Mail: <span className="text-accent-text">{report.mailProvider}</span>
                    {report.nameservers.length > 0 && (
                      <> · NS: {report.nameservers[0]}</>
                    )}
                  </p>
                </div>

                <div className="lg:col-span-4 grid grid-cols-4 gap-2 text-center font-mono">
                  <div className="border border-hair bg-paper p-2.5">
                    <span className="block text-lg font-semibold text-success-text">
                      {report.counts.pass}
                    </span>
                    <span className="text-[11px] text-mute">PASS</span>
                  </div>
                  <div className="border border-hair bg-paper p-2.5">
                    <span className="block text-lg font-semibold text-amber-300">
                      {report.counts.warn}
                    </span>
                    <span className="text-[11px] text-mute">WARN</span>
                  </div>
                  <div className="border border-hair bg-paper p-2.5">
                    <span className="block text-lg font-semibold text-rose-300">
                      {report.counts.fail}
                    </span>
                    <span className="text-[11px] text-mute">FAIL</span>
                  </div>
                  <div className="border border-hair bg-paper p-2.5">
                    <span className="block text-lg font-semibold text-accent-text">
                      {report.counts.info}
                    </span>
                    <span className="text-[11px] text-mute">INFO</span>
                  </div>
                </div>

                <div className="lg:col-span-3 flex items-baseline justify-between border border-hair bg-paper px-4 py-3 lg:justify-end lg:gap-2">
                  <span className="font-mono text-xs uppercase text-mute">
                    Score
                  </span>
                  <span className="font-mono text-3xl font-semibold text-accent-text">
                    {report.score}
                  </span>
                  <span className="font-mono text-xs text-mute">/ 100</span>
                </div>
              </div>

              {/* Grouped check sections */}
              {(["sec", "net", "sys"] as const).map((pillar) => {
                const items = groupedChecks[pillar];
                if (items.length === 0) return null;
                const meta = PILLAR_LABELS[pillar];
                return (
                  <div key={pillar} className="border border-hair bg-surface">
                    <div className="flex items-center justify-between border-b border-hair bg-paper px-5 py-3">
                      <span className="font-mono text-xs font-semibold text-accent-text">
                        {meta.code}
                      </span>
                      <span className="font-display text-sm font-semibold text-ink">
                        {meta.name}
                      </span>
                    </div>
                    <div className="divide-y divide-hair">
                      {items.map((item) => {
                        const badge = STATUS_STYLE[item.status];
                        return (
                          <div key={item.id} className="p-5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span
                                className={`border px-2 py-0.5 font-mono text-[11px] font-semibold ${badge.className}`}
                              >
                                {badge.tag}
                              </span>
                              <h3 className="font-display text-base font-semibold text-ink">
                                {item.label}
                              </h3>
                            </div>
                            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                              {item.summary}
                            </p>
                            {item.recommendation && (
                              <p className="mt-2 text-sm text-ink">
                                <span className="font-mono text-xs text-accent-text mr-1.5">
                                  FIX →
                                </span>
                                {item.recommendation}
                              </p>
                            )}
                            {item.technicalDetail && (
                              <pre className="mt-3 overflow-x-auto border border-hair bg-paper px-3 py-2 font-mono text-xs text-mute">
                                {item.technicalDetail}
                              </pre>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Export & Follow-up Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border border-hair bg-surface p-5 print:hidden">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void copySummary()}
                    className="border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-mute cursor-pointer"
                  >
                    {copied ? "Copied Plain-English Summary ✓" : "Copy Summary"}
                  </button>
                  <button
                    type="button"
                    onClick={downloadJson}
                    className="border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-mute cursor-pointer"
                  >
                    Download JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      trackReportExport("deep_checkup", "print_pdf");
                      window.print();
                    }}
                    className="border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-mute cursor-pointer"
                  >
                    Print / PDF
                  </button>
                </div>

                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                    `[proc0 Checkup] ${report.domain} (Score: ${report.score}/100)`
                  )}&body=${encodeURIComponent(buildPlainSummary(report))}`}
                  onClick={() =>
                    trackEvent("contact_fallback_action", {
                      action: "mailto",
                      source: "deep_checkup",
                    })
                  }
                  className="inline-flex items-center justify-center bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
                >
                  Email Findings for Help →
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Local Office Network & PC Audit CLI */}
      {tab === "lan-cli" && (
        <div className="space-y-6">
          <div className="border border-hair bg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <ToolkitSectionHeading
                  eyebrow="Zero-Dependency Local Script // Windows, macOS &amp; Linux"
                  title="Inspect your inside office network safely."
                >
                  A website on the internet cannot—and should not—see inside your
                  office Wi-Fi, router, or workstations. Download{" "}
                  <code className="font-mono text-accent-text">proc0_audit.py</code>{" "}
                  and run it directly from any computer connected to your office
                  network. It uses only standard Python 3 (no packages to install,
                  never changes settings, and sends zero data anywhere).
                </ToolkitSectionHeading>
              </div>

              <a
                href="/tools/proc0_audit.py"
                download="proc0_audit.py"
                onClick={() =>
                  trackEvent("file_download", {
                    file_name: "proc0_audit.py",
                    source: "checkup_lan_cli",
                  })
                }
                className="inline-flex items-center justify-center bg-accent px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text shrink-0"
              >
                Download proc0_audit.py
              </a>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              <div className="border border-hair bg-paper p-4">
                <p className="font-mono text-xs font-semibold text-accent-text">
                  proc0/net // LOCAL LAN CHECKS
                </p>
                <ul className="mt-2.5 space-y-1.5 text-sm text-ink-secondary">
                  <li>• Detects your default gateway / router IP</li>
                  <li>• Checks router for risky exposed admin/file ports (21, 23, 80, 445, 3389, 8080)</li>
                  <li>• Tests DNS lookup latency &amp; local subnet layout</li>
                </ul>
              </div>
              <div className="border border-hair bg-paper p-4">
                <p className="font-mono text-xs font-semibold text-accent-text">
                  proc0/sec // EMAIL &amp; HOST POSTURE
                </p>
                <ul className="mt-2.5 space-y-1.5 text-sm text-ink-secondary">
                  <li>• Full MX, SPF, DMARC, DKIM &amp; MTA-STS check</li>
                  <li>• Read-only check for active OS firewall (ufw / firewalld / netsh / pf)</li>
                  <li>• Checks for risky listening ports on your workstation</li>
                </ul>
              </div>
              <div className="border border-hair bg-paper p-4">
                <p className="font-mono text-xs font-semibold text-accent-text">
                  proc0/sys // WEBSITE &amp; REPORTS
                </p>
                <ul className="mt-2.5 space-y-1.5 text-sm text-ink-secondary">
                  <li>• SSL cert expiry, TLS version &amp; HTTP→HTTPS redirect</li>
                  <li>• Security headers &amp; CAA record check</li>
                  <li>• Exports clean Markdown or JSON reports</li>
                </ul>
              </div>
            </div>

            <div className="mt-6 space-y-3 border border-hair bg-paper p-5">
              <p className="font-mono text-xs uppercase tracking-wider text-mute">
                Quick Usage Commands
              </p>
              <pre className="overflow-x-auto font-mono text-xs text-accent-text leading-relaxed">
{`# 1. Run full Email + Website + Local Office Network check:
python3 proc0_audit.py --domain yourbusiness.com --lan

# 2. Save a plain-English Markdown report to share or review:
python3 proc0_audit.py --domain yourbusiness.com --lan --markdown office-report.md

# 3. Local office network & workstation check only (no domain needed):
python3 proc0_audit.py --lan`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Office & Compliance Self-Check */}
      {tab === "internal" && (
        <CheckupProvider>
          <div className="border border-hair bg-surface p-6 sm:p-8">
            <ToolkitSectionHeading
              eyebrow="Internal Office &amp; Cloud Readiness"
              title="The 10 things automated scanners can&apos;t verify for you."
            >
              Most breaches—and most failed third-party compliance audits—come
              down to internal habits: missing MFA, un-tested Microsoft 365
              backups, former employees still having logins, or guest Wi-Fi
              sharing the same network as your billing PCs.
            </ToolkitSectionHeading>
            <ReadinessChecklist />
          </div>
        </CheckupProvider>
      )}
    </div>
  );
}
