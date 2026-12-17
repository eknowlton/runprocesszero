"use client";

import { useState } from "react";
import type { EmailVerifyReport } from "@/lib/security-tools";
import { CopyTextButton, FindingList } from "@/components/tools/ToolUiPrimitives";
import { trackEvent, trackToolRun } from "@/lib/analytics";
import { SITE_DOMAIN } from "@/lib/site-config";

const EXTRA_SENDERS = [
  { id: "mailchimp", label: "Mailchimp", spf: "include:servers.mcsv.net" },
  { id: "constantcontact", label: "Constant Contact", spf: "include:spf.constantcontact.com" },
  { id: "quickbooks", label: "QuickBooks / Intuit", spf: "include:_spf.intuit.com" },
  { id: "hubspot", label: "HubSpot", spf: "include:spf.hubspotemail.net" },
];

export function EmailSecurityPanel() {
  const [domain, setDomain] = useState("");
  const [customSelector, setCustomSelector] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<EmailVerifyReport | null>(null);

  // Client-side SPF & DMARC builder state
  const [builderDomain, setBuilderDomain] = useState("yourcompany.com");
  const [mailHost, setMailHost] = useState<"m365" | "google" | "zoho" | "none">("m365");
  const [extras, setExtras] = useState<string[]>([]);
  const [customInclude, setCustomInclude] = useState("");
  const [spfMode, setSpfMode] = useState<"~all" | "-all">("~all");
  const [dmarcPolicy, setDmarcPolicy] = useState<"none" | "quarantine" | "reject">("quarantine");
  const [ruaEmail, setRuaEmail] = useState("dmarc@yourcompany.com");

  async function runEmailCheck(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter your business domain (for example, northcountrysupply.com).");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/email-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: clean,
          selector: customSelector.trim() || undefined,
        }),
      });
      const data = (await res.json()) as EmailVerifyReport & { error?: string };
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not inspect email records.");
        return;
      }
      setReport(data);
      trackToolRun("email_security", {
        isSample: clean.toLowerCase() === SITE_DOMAIN.toLowerCase(),
      });
      setBuilderDomain(data.domain);
      setRuaEmail(`dmarc@${data.domain}`);
    } catch {
      setError("Network error checking email security.");
    } finally {
      setLoading(false);
    }
  }

  function toggleExtra(id: string) {
    setExtras((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  // Build SPF TXT string
  const spfParts = ["v=spf1"];
  if (mailHost === "m365") spfParts.push("include:spf.protection.outlook.com");
  if (mailHost === "google") spfParts.push("include:_spf.google.com");
  if (mailHost === "zoho") spfParts.push("include:zoho.com");
  for (const extra of EXTRA_SENDERS) {
    if (extras.includes(extra.id)) spfParts.push(extra.spf);
  }
  const cleanInclude = customInclude.trim().replace(/^include:/i, "");
  if (cleanInclude) {
    spfParts.push(`include:${cleanInclude}`);
  }
  spfParts.push(mailHost === "none" && extras.length === 0 && !cleanInclude ? "-all" : spfMode);
  const generatedSpf = spfParts.join(" ");

  const cleanRua = ruaEmail.trim();
  const generatedDmarc = `v=DMARC1; p=${dmarcPolicy};${
    cleanRua ? ` rua=mailto:${cleanRua};` : ""
  } adkim=r; aspf=r;`;

  return (
    <div className="space-y-8">
      {/* Live Email Inspector */}
      <div className="space-y-6">
        <div className="border border-hair bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                Email Security Inspector // MX · SPF · DMARC · DKIM · MTA-STS
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink">
                Can scammers spoof your company&apos;s email?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Verifies mail routing, counts SPF DNS lookups toward the 10-lookup
                RFC limit, inspects DMARC enforcement, probes DKIM selectors, and
                checks MTA-STS / BIMI.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDomain(SITE_DOMAIN);
                void runEmailCheck(SITE_DOMAIN);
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
              void runEmailCheck(domain);
            }}
            className="mt-6 grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-6">
              <label htmlFor="email-domain-input" className="sr-only">
                Business domain
              </label>
              <input
                id="email-domain-input"
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="yourbusiness.com"
                className="w-full border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="dkim-selector-input" className="sr-only">
                Optional DKIM selector
              </label>
              <input
                id="dkim-selector-input"
                type="text"
                value={customSelector}
                onChange={(e) => setCustomSelector(e.target.value)}
                placeholder="DKIM selector (optional)"
                className="w-full border border-hair bg-paper px-4 py-3 font-mono text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-3 inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Checking Mail DNS..." : "Inspect Email"}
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
            <div className="grid gap-4 border border-hair bg-surface p-5 sm:grid-cols-3">
              <div>
                <span className="font-mono text-[11px] uppercase text-mute block">
                  Mail Provider
                </span>
                <span className="mt-1 block text-base font-semibold text-ink">
                  {report.mailProvider}
                </span>
              </div>
              <div>
                <span className="font-mono text-[11px] uppercase text-mute block">
                  Spoofing Risk Verdict
                </span>
                <span
                  className={`mt-1 block font-mono text-base font-semibold ${
                    report.spoofingRisk === "Low Risk"
                      ? "text-success-text"
                      : report.spoofingRisk === "Moderate Risk"
                        ? "text-amber-300"
                        : "text-rose-300"
                  }`}
                >
                  {report.spoofingRisk}
                </span>
              </div>
              <div>
                <span className="font-mono text-[11px] uppercase text-mute block">
                  SPF DNS Lookups Used
                </span>
                <span className="mt-1 block font-mono text-base text-ink">
                  {report.spfLookupEstimate} / 10 max
                </span>
              </div>
            </div>

            <FindingList findings={report.findings} />
          </div>
        )}
      </div>

      {/* SPF & DMARC DNS Record Builder (100% Client-Side) */}
      <div className="border border-hair bg-surface p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
          Free DNS Generator // 100% Client-Side
        </p>
        <h3 className="mt-2 font-display text-xl font-bold text-ink">
          SPF &amp; DMARC Record Builder
        </h3>
        <p className="mt-2 text-sm text-ink-secondary">
          Missing SPF or DMARC? Select the services that legitimately send email
          for your company and copy the ready-to-paste DNS TXT records.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-xs uppercase text-mute">
                  Primary Mail Host
                </label>
                <select
                  value={mailHost}
                  onChange={(e) =>
                    setMailHost(e.target.value as "m365" | "google" | "zoho" | "none")
                  }
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="m365">Microsoft 365</option>
                  <option value="google">Google Workspace</option>
                  <option value="zoho">Zoho Mail</option>
                  <option value="none">Domain sends no email</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-xs uppercase text-mute">
                  SPF Strictness
                </label>
                <select
                  value={spfMode}
                  onChange={(e) => setSpfMode(e.target.value as "~all" | "-all")}
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="~all">~all (SoftFail — safest rollout)</option>
                  <option value="-all">-all (HardFail — strict)</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block font-mono text-xs uppercase text-mute">
                Also sends email on your behalf
              </span>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {EXTRA_SENDERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleExtra(s.id)}
                    className={`border px-3 py-2 text-left text-xs font-mono transition-colors cursor-pointer ${
                      extras.includes(s.id)
                        ? "border-accent bg-accent/10 text-accent-text"
                        : "border-hair bg-paper text-ink-secondary hover:border-mute"
                    }`}
                  >
                    {extras.includes(s.id) ? "[x] " : "[ ] "}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-xs uppercase text-mute">
                  Custom include domain (optional)
                </label>
                <input
                  type="text"
                  value={customInclude}
                  onChange={(e) => setCustomInclude(e.target.value)}
                  placeholder="mail.vendor.com"
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 font-mono text-xs text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-xs uppercase text-mute">
                  DMARC Policy
                </label>
                <select
                  value={dmarcPolicy}
                  onChange={(e) =>
                    setDmarcPolicy(
                      e.target.value as "none" | "quarantine" | "reject"
                    )
                  }
                  className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="none">p=none (Monitor reports first)</option>
                  <option value="quarantine">p=quarantine (Send fakes to spam)</option>
                  <option value="reject">p=reject (Block fakes outright)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-xs uppercase text-mute">
                DMARC aggregate report address (rua)
              </label>
              <input
                type="email"
                value={ruaEmail}
                onChange={(e) => setRuaEmail(e.target.value)}
                placeholder={`dmarc@${builderDomain}`}
                className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 font-mono text-xs text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Output records */}
          <div className="space-y-4">
            <div className="border border-hair bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-accent-text">
                  TXT Record 1 · Host: @ (root domain)
                </span>
                <CopyTextButton
                  text={generatedSpf}
                  label="Copy SPF"
                  onCopy={() =>
                    trackEvent("dns_record_copied", { record_type: "spf" })
                  }
                />
              </div>
              <pre className="mt-2.5 overflow-x-auto font-mono text-xs text-ink">
                {generatedSpf}
              </pre>
            </div>

            <div className="border border-hair bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-accent-text">
                  TXT Record 2 · Host: _dmarc
                </span>
                <CopyTextButton
                  text={generatedDmarc}
                  label="Copy DMARC"
                  onCopy={() =>
                    trackEvent("dns_record_copied", { record_type: "dmarc" })
                  }
                />
              </div>
              <pre className="mt-2.5 overflow-x-auto font-mono text-xs text-ink">
                {generatedDmarc}
              </pre>
            </div>

            <p className="font-mono text-[11px] leading-relaxed text-mute">
              Tip: Only publish ONE v=spf1 TXT record per domain. Start DMARC at
              p=none for 2 weeks if you aren&apos;t sure whether billing or payroll
              software sends mail under your domain.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
