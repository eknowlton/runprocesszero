import type { Metadata } from "next";
import Link from "next/link";
import { CheckupProvider } from "@/components/CheckupContext";
import { ContactForm } from "@/components/ContactForm";
import { DomainTrustChecker } from "@/components/DomainTrustChecker";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { CONTACT_EMAIL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Commercial Insurance Broker Readiness | Process Zero (proc0)",
  description:
    "Fast 48-hour Init Checkups and MFA, EDR/MDR, immutable backup, and SPF/DMARC remediation for Syracuse & Watertown SMBs stuck on cyber liability underwriting.",
};

const CARRIER_CONTROLS = [
  {
    code: "01 / MFA",
    title: "Enforced MFA Across Email & Remote Access",
    detail:
      "Turned on across every Microsoft 365 / Google Workspace seat, admin portal, and VPN—not just executives.",
  },
  {
    code: "02 / EDR + MDR",
    title: "Managed Endpoint Detection & Response",
    detail:
      "Deployed across all workstations and servers with 24/7 SOC monitoring—not consumer antivirus.",
  },
  {
    code: "03 / BACKUPS",
    title: "Immutable Cloud & Off-Site Backups",
    detail:
      "Automated M365/Google Workspace backups plus isolated server snapshots with documented restore verification.",
  },
  {
    code: "04 / DNS + SSL",
    title: "Clean SPF, DKIM, DMARC & Valid SSL",
    detail:
      "Automated carrier external scans routinely flag missing DMARC or expired SSL. We clean up DNS and web certificates together.",
  },
];

const WORKFLOW = [
  {
    step: "48 HOURS",
    title: "Rapid Init Checkup for Your Client",
    detail:
      "Send a stuck SMB owner our way. Within 48 hours we review their M365 tenant, endpoints, backups, and public DNS/SSL and map exact underwriting gaps.",
  },
  {
    step: "1–2 WEEKS",
    title: "Deploy Controls Without Enterprise Bloat",
    detail:
      "We implement MFA, EDR/MDR, immutable backups, and SPF/DMARC cleanly—comfortable down to 1–15 seat offices ($350/mo floor) that big MSPs turn away.",
  },
  {
    step: "BIND READY",
    title: "Technical Questionnaire Completed",
    detail:
      "We complete and verify the technical portions of your carrier underwriting forms so the policy binds smoothly, and refer our own IT clients back to you.",
  },
];

export default function BrokersPage() {
  return (
    <CheckupProvider>
      <div className="min-h-screen flex flex-col bg-paper text-ink">
        <SiteHeader ctaHref="#contact" ctaLabel="Partner With proc0" />

        <main className="flex-1">
          {/* Hero */}
          <section className="border-b border-hair">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
              <div className="max-w-3xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Broker Partner Program // Syracuse · Watertown · I-81 NY
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.08]">
                  Unstick your SMB clients&apos; cyber liability renewals in 1–2 weeks.
                </h1>
                <p className="mt-5 text-base leading-relaxed text-ink-secondary sm:text-lg">
                  When a 5–40 person clinic, contractor, or law office gets
                  handed a 4-page cyber underwriting questionnaire, deals stall
                  because nobody in their office knows how to deploy MFA, EDR,
                  immutable backups, or DMARC.{" "}
                  <strong className="font-semibold text-ink">
                    Process Zero (<code className="font-mono text-accent-text">proc0/sec</code>)
                  </strong>{" "}
                  puts the exact technical controls in place fast—so your
                  policy can bind.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#broker-scan"
                    className="inline-flex items-center justify-center bg-accent px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
                  >
                    Scan a Client&apos;s Domain Now
                  </a>
                  <a
                    href="#contact"
                    className="inline-flex items-center justify-center border border-hair bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-mute"
                  >
                    Trade Local Referrals
                  </a>
                  <Link
                    href="/"
                    className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text"
                  >
                    ← Back to Main Overview
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* Carrier Controls */}
          <section className="border-b border-hair bg-surface/40">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  What Carriers Flag Most
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Four technical hurdles keeping policies from binding.
                </h2>
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {CARRIER_CONTROLS.map((ctrl) => (
                  <div
                    key={ctrl.code}
                    className="border border-hair bg-paper p-5"
                  >
                    <span className="font-mono text-xs font-semibold text-accent-text">
                      {ctrl.code}
                    </span>
                    <h3 className="mt-2 font-display text-base font-bold text-ink">
                      {ctrl.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {ctrl.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 border border-hair bg-paper px-5 py-4 text-sm text-ink-secondary">
                <span className="font-mono text-xs uppercase tracking-wider text-success-text font-semibold mr-2">
                  [STRICT BOUNDARY]
                </span>
                <strong className="font-semibold text-ink">
                  We never sell, broker, or advise on insurance policies:
                </strong>{" "}
                <code className="font-mono text-accent-text">proc0/sec</code> is
                strictly technical controls implementation and readiness
                documentation. Your agency keeps the insurance relationship—and
                when our IT clients ask for Cyber Liability coverage, we refer
                them back to local partner brokers.
              </div>
            </div>
          </section>

          {/* Live Domain Scanner for Brokers */}
          <section id="broker-scan" className="border-b border-hair">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
              <DomainTrustChecker
                eyebrow="Broker Pre-Screen Tool // Instant External Check"
                heading="Spot automated carrier scan flags before submitting an application."
                subheading="Type your prospect's domain below to check SPF, DMARC, mail platform (Microsoft 365 vs Google), and SSL in real time—and print or attach the findings to an Init Checkup intro."
              />
            </div>
          </section>

          {/* 3-step workflow */}
          <section className="border-b border-hair bg-surface/40">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Mutual Referral Loop
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  From stalled renewal to clean bind.
                </h2>
              </div>

              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {WORKFLOW.map((item) => (
                  <div
                    key={item.step}
                    className="border border-hair bg-paper p-6"
                  >
                    <span className="inline-block border border-accent/40 bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-accent-text">
                      {item.step}
                    </span>
                    <h3 className="mt-3 font-display text-lg font-bold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Contact */}
          <section id="contact">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Broker Intro // 15-Minute Coffee or Call
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Refer a stuck client or set up a mutual referral loop.
                </h2>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Big regional MSPs turn away 5–15 person shops. Process Zero
                  works comfortably down to $350/month retainers and standalone
                  readiness projects so your small commercial accounts get taken
                  care of quickly.
                </p>
                <div className="mt-6 space-y-3 border-t border-hair pt-5 text-sm">
                  <div>
                    <span className="font-mono text-xs text-mute uppercase block">
                      Principal Engineer
                    </span>
                    <span className="text-ink">Ethan Knowlton</span>
                  </div>
                  <div>
                    <span className="font-mono text-xs text-mute uppercase block">
                      Direct Email
                    </span>
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="font-mono text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <ContactForm defaultTopic="Insurance Broker Partnership" />
              </div>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </CheckupProvider>
  );
}
