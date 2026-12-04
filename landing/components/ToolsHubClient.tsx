"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckupProvider } from "@/components/CheckupContext";
import { ReadinessChecklist } from "@/components/ReadinessChecklist";
import { DomainVerifyPanel } from "@/components/tools/DomainVerifyPanel";
import { EmailSecurityPanel } from "@/components/tools/EmailSecurityPanel";
import { PassphraseToolPanel } from "@/components/tools/PassphraseToolPanel";
import { PhishingHeaderPanel } from "@/components/tools/PhishingHeaderPanel";
import { WebSecurityPanel } from "@/components/tools/WebSecurityPanel";

export type ToolKey =
  | "domain"
  | "email"
  | "web"
  | "phishing"
  | "passphrase"
  | "office";

const TOOL_TABS: {
  id: ToolKey;
  code: string;
  title: string;
  tagline: string;
}[] = [
  {
    id: "domain",
    code: "01 // DOMAIN",
    title: "Domain Ownership & Lock",
    tagline: "Registrar, expiry, transfer lock, DNSSEC & CAA",
  },
  {
    id: "email",
    code: "02 // EMAIL",
    title: "Email Security & SPF/DMARC Builder",
    tagline: "MX, SPF lookup meter, DMARC, DKIM & generator",
  },
  {
    id: "web",
    code: "03 // WEBSITE",
    title: "SSL & Security Headers",
    tagline: "TLS expiry, HTTPS redirect & A–F header grade",
  },
  {
    id: "phishing",
    code: "04 // PHISHING",
    title: "Link & Header Inspector",
    tagline: "Offline suspicious link & email header reader",
  },
  {
    id: "passphrase",
    code: "05 // PASSWORDS",
    title: "Passphrase & Wi-Fi Key Gen",
    tagline: "Offline browser crypto passphrase generator",
  },
  {
    id: "office",
    code: "06 // OFFICE LAN",
    title: "Office Checklist & LAN CLI",
    tagline: "10-point internal scorecard + local audit tool",
  },
];

function isToolKey(val: string | null): val is ToolKey {
  return (
    val === "domain" ||
    val === "email" ||
    val === "web" ||
    val === "phishing" ||
    val === "passphrase" ||
    val === "office"
  );
}

export function ToolsHubClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const param = searchParams.get("tool");
  const active: ToolKey = isToolKey(param) ? param : "domain";

  function selectTool(next: ToolKey) {
    router.replace(`/tools?tool=${next}`, { scroll: false });
  }

  return (
    <div className="space-y-8">
      {/* Tool Navigation Grid */}
      <div className="grid gap-2 border border-hair bg-surface p-2 sm:grid-cols-2 lg:grid-cols-3">
        {TOOL_TABS.map((t) => {
          const isCurrent = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTool(t.id)}
              className={`p-3.5 text-left transition-colors cursor-pointer ${
                isCurrent
                  ? "bg-accent text-paper"
                  : "bg-paper text-ink-secondary hover:text-ink"
              }`}
            >
              <span className="block font-mono text-[11px] uppercase tracking-wider opacity-80">
                {t.code}
              </span>
              <span className="mt-0.5 block font-display text-sm font-bold">
                {t.title}
              </span>
              <span
                className={`mt-1 block text-xs ${
                  isCurrent ? "text-paper/80" : "text-mute"
                }`}
              >
                {t.tagline}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tool Panel */}
      <div>
        {active === "domain" && <DomainVerifyPanel />}
        {active === "email" && <EmailSecurityPanel />}
        {active === "web" && <WebSecurityPanel />}
        {active === "phishing" && <PhishingHeaderPanel />}
        {active === "passphrase" && <PassphraseToolPanel />}
        {active === "office" && (
          <div className="space-y-6">
            <div className="border border-hair bg-surface p-6 sm:p-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Local Office Network Audit // proc0_audit.py
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold text-ink">
                  Want to scan your office router, DNS speed &amp; combined score?
                </h2>
                <p className="mt-2 text-sm text-ink-secondary">
                  Run our combined Domain + Email + Web + Office LAN checkup on
                  the <Link href="/checkup" className="text-accent-text underline">Checkup Page</Link>,
                  or download the zero-dependency Python script to inspect your
                  internal office Wi-Fi gateway and PC firewall directly.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <a
                  href="/tools/proc0_audit.py"
                  download="proc0_audit.py"
                  className="bg-accent px-4 py-2.5 text-sm font-semibold text-paper hover:bg-accent-text"
                >
                  Download proc0_audit.py
                </a>
                <Link
                  href="/checkup"
                  className="border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:border-mute"
                >
                  Open Combined Checkup
                </Link>
              </div>
            </div>

            <CheckupProvider>
              <div className="border border-hair bg-surface p-6 sm:p-8">
                <ReadinessChecklist />
              </div>
            </CheckupProvider>
          </div>
        )}
      </div>
    </div>
  );
}
