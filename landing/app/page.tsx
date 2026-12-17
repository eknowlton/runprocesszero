import Link from "next/link";
import { CheckupProvider } from "@/components/CheckupContext";
import { ContactForm } from "@/components/ContactForm";
import { DomainTrustChecker } from "@/components/DomainTrustChecker";
import { PidZeroMark } from "@/components/PidZeroMark";
import { ProcessTreeDiagram } from "@/components/ProcessTreeDiagram";
import { ReadinessChecklist } from "@/components/ReadinessChecklist";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TrustPledgeSection } from "@/components/TrustPledgeSection";
import { formatBlogDate, getAllPostMetas } from "@/lib/blog";
import { CONTACT_EMAIL, SITE_DOMAIN } from "@/lib/site-config";

const PILLARS = [
  {
    code: "proc0/sec",
    title: "Cybersecurity & Compliance Readiness",
    summary:
      "Sensible guardrails that keep threats out without locking your team out—plus the technical controls and documentation required for third-party compliance.",
    items: [
      "MFA across Microsoft 365 & Google Workspace",
      "Managed EDR/MDR endpoint monitoring",
      "Immutable M365 & off-site server backups",
      "SPF, DKIM, DMARC & compliance questionnaires",
    ],
  },
  {
    code: "proc0/net",
    title: "Office Networking & On-Site IT",
    summary:
      "Boringly reliable networks, workstations, and hardware—whether it's a segmented clinic Wi-Fi setup or a printer jamming on Tuesday morning.",
    items: [
      "Remote helpdesk + weekly OS/app patching",
      "On-site support along the I-81 corridor",
      "Business firewalls, switches & segmented Wi-Fi",
      "New hire laptop setup & clean offboarding",
    ],
  },
  {
    code: "proc0/sys",
    title: "Websites, DNS & Software Systems",
    summary:
      "Traditional MSPs won't touch your website, and web freelancers vanish. Keeping web, DNS, and IT together eliminates finger-pointing.",
    items: [
      "Managed website hosting, SSL & daily backups",
      "Routine staff, photo & service page edits",
      "Domain registrar & DNS cleanup you actually own",
      "Light automation & internal office tooling",
    ],
  },
];

const PLANS = [
  {
    name: "Essentials",
    price: "$95",
    unit: "/ user / mo",
    audience:
      "Everything a small office needs day-to-day—short of web management or full on-site retainers.",
    featured: false,
    includes: [
      "Remote helpdesk for PCs, Microsoft 365 & printers",
      "24/7 monitoring & automated OS/app patching",
      "Managed EDR antivirus, MFA & email security (SPF/DKIM/DMARC)",
      "Automated M365 / Google Workspace cloud backups",
      "Firewall & Wi-Fi monitoring + compliance readiness basics",
    ],
  },
  {
    name: "All-Inclusive",
    price: "$135",
    unit: "/ user / mo",
    audience:
      "Adds on-site support, 24/7 MDR, and website care for Syracuse & North Country SMBs.",
    featured: true,
    includes: [
      "Everything in Essentials",
      "On-site support (PCs, printers, network gear)",
      "24/7 MDR monitoring + off-site server backups",
      "Third-party compliance readiness & questionnaire support",
      "Company website hosting, SSL, backups & monthly edits",
    ],
  },
  {
    name: "Web & Sys Retainer",
    price: "$125–$275",
    unit: "/ mo",
    audience: "Standalone website, hosting & DNS care if IT is already covered.",
    featured: false,
    includes: [
      "Managed hosting, SSL & uptime monitoring",
      "Daily off-site backups & security patching",
      "1–2 hours/mo of content & site updates",
      "New small-business websites from $1,800+",
    ],
  },
];

const STEPS = [
  {
    step: "01",
    title: "Run an Init Checkup",
    detail:
      "A 30-minute plain-English review of your M365 security, backups, firewall, and website/DNS. You keep a clear list of quick wins and real risks.",
  },
  {
    step: "02",
    title: "Clean up the root layer",
    detail:
      "Turn on MFA, deploy EDR and immutable backups, label and document your network gear, and confirm your company owns its domain and site.",
  },
  {
    step: "03",
    title: "Quiet, boringly reliable ops",
    detail:
      "Patching and monitoring run silently in the background. When someone needs help, they talk directly to one engineer who knows your office.",
  },
];

const FREE_TOOLS = [
  {
    code: "01 // DOMAIN",
    title: "Domain Ownership & Lock Check",
    summary:
      "Verify registrar, expiration date, transfer lock status, DNSSEC, and CAA SSL locks via live RDAP.",
    href: "/tools?tool=domain",
  },
  {
    code: "02 // EMAIL",
    title: "Email Security & SPF/DMARC Builder",
    summary:
      "Audit MX, SPF lookup count, DMARC, DKIM & MTA-STS—then generate copy-paste DNS records.",
    href: "/tools?tool=email",
  },
  {
    code: "03 // WEBSITE",
    title: "Website SSL & Security Headers",
    summary:
      "Check TLS certificate expiration, HTTP→HTTPS redirects, and get an A–F browser header grade.",
    href: "/tools?tool=web",
  },
  {
    code: "04 // WEBSITE GROWTH",
    title: "SEO & Website Growth Audit",
    summary:
      "Review search-result basics, homepage terms, broken-link samples, and exposed server software update status.",
    href: "/tools?tool=marketing",
  },
  {
    code: "05 // PHISHING",
    title: "Suspicious Link & Header Reader",
    summary:
      "Inspect questionable links and raw email headers locally in your browser without clicking.",
    href: "/tools?tool=phishing",
  },
  {
    code: "06 // PASSWORDS",
    title: "Passphrase & Wi-Fi Key Generator",
    summary:
      "Generate strong admin passphrases and 20-character WPA2/WPA3 Wi-Fi keys 100% offline.",
    href: "/tools?tool=passphrase",
  },
  {
    code: "07 // ALL-IN-ONE",
    title: "Full Checkup & Office LAN Script",
    summary:
      "Run a combined domain/email/web report or download proc0_audit.py to check your local office LAN.",
    href: "/checkup",
  },
];

export const dynamic = "force-static";

function LatestGuidesSection() {
  const posts = getAllPostMetas().slice(0, 3);
  if (posts.length === 0) return null;

  return (
    <section id="blog" className="border-b border-hair">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
              Field Notes // proc0/log
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Plain-English guides for small-business IT &amp; security.
            </h2>
          </div>
          <Link
            href="/blog"
            className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent shrink-0"
          >
            Read all articles →
          </Link>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="flex flex-col justify-between border border-hair bg-surface p-6 transition-colors hover:border-accent/60"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-mute">
                  <span className="text-accent-text">{post.pillar}</span>
                  <span>·</span>
                  <time dateTime={post.date}>{formatBlogDate(post.date)}</time>
                  <span>·</span>
                  <span>{post.readingTimeMinutes} min</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-ink">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="hover:text-accent-text transition-colors"
                  >
                    {post.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {post.description}
                </p>
              </div>
              <Link
                href={`/blog/${post.slug}`}
                className="mt-5 inline-block font-mono text-xs font-semibold text-accent-text hover:underline"
              >
                Read guide →
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <CheckupProvider>
      <div className="min-h-screen flex flex-col bg-paper text-ink">
        <SiteHeader />

        <main className="flex-1">
          {/* Hero: Answer-first compact split + proc0 specification card */}
          <section className="border-b border-hair">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Process Zero // {SITE_DOMAIN}
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.08]">
                  Good tech starts from the ground up. Great tech starts at zero.
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                  Friendly support, serious security, and networks that actually
                  behave. <strong className="font-semibold text-ink">Process Zero</strong>{" "}
                  gives 5–50 person businesses between Syracuse and Watertown one
                  direct engineer for office IT, third-party compliance readiness, and
                  your company website—with month-to-month terms and zero lock-in.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#check"
                    className="inline-flex items-center justify-center bg-accent px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
                  >
                    Run 5-Sec Domain Check
                  </a>
                  <a
                    href="#contact"
                    className="inline-flex items-center justify-center border border-hair bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-mute"
                  >
                    Book Init Checkup
                  </a>
                  <a
                    href="#pricing"
                    className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text"
                  >
                    Flat-rate pricing ↓
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="border border-hair bg-surface p-5 sm:p-6">
                  <div className="flex items-baseline justify-between border-b border-hair pb-4">
                    <div>
                      <p className="font-mono text-5xl font-semibold tracking-tight text-accent-text sm:text-6xl">
                        proc0
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-mute">
                        <PidZeroMark size="xs" framed />
                        <span>· Ethan Knowlton // Principal Engineer</span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-success-text">
                      <span className="h-2 w-2 bg-success" />
                      ACCEPTING SMBs
                    </span>
                  </div>

                  <dl className="mt-4 space-y-2.5 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="font-mono text-xs text-mute">CORRIDOR</dt>
                      <dd className="text-right text-ink-secondary">
                        Syracuse · Oswego · Watertown · Fort Drum
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-mono text-xs text-mute">TERMS</dt>
                      <dd className="text-right font-mono text-success-text">
                        Month-to-month · Client-owned keys
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-mono text-xs text-mute">RETAINERS</dt>
                      <dd className="text-right font-mono text-ink">
                        From $95/user/mo ($350/mo floor)
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-mono text-xs text-mute">HOURLY</dt>
                      <dd className="text-right font-mono text-ink">
                        $95/hr NNY · $125/hr SYR
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </section>

          {/* Root Process Story + Voice Tenets */}
          <section className="border-b border-hair bg-surface/50">
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
                <div className="lg:col-span-5">
                  <p className="font-mono text-xs uppercase tracking-widest text-mute">
                    The Root Process Idea
                  </p>
                  <blockquote className="mt-3 border-l-2 border-accent pl-4 font-display text-xl font-medium leading-snug text-ink sm:text-2xl">
                    We set up your root layer right, so your stack plays nice.
                  </blockquote>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                    In Linux, the kernel starts one foundational process and
                    every service downstream spawns from it. When that first
                    layer is messy, everything inherits the headache. The same
                    is true in a 20-person office.
                  </p>
                </div>

                <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
                  <div className="border border-hair bg-paper p-4">
                    <p className="font-mono text-xs font-semibold text-accent-text">
                      01 / HUMAN FIRST
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      Plain English over coffee—no jargon, no condescending
                      lecturing, and one direct engineer when something breaks.
                    </p>
                  </div>
                  <div className="border border-hair bg-paper p-4">
                    <p className="font-mono text-xs font-semibold text-accent-text">
                      02 / SAFE BY DEFAULT
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      MFA, EDR, and backups that keep threats out without
                      turning every workday login into an obstacle course.
                    </p>
                  </div>
                  <div className="border border-hair bg-paper p-4">
                    <p className="font-mono text-xs font-semibold text-accent-text">
                      03 / BORINGLY RELIABLE
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      The best office infrastructure is the kind you forget is
                      there because it doesn&apos;t break on Tuesday morning.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Live Domain & Email Trust Checkup Tool */}
          <section id="check" className="border-b border-hair">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
              <DomainTrustChecker />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-mute">
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href="/tools"
                    className="font-mono text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
                  >
                    Open All 6 Free Security Tools →
                  </Link>
                  <Link
                    href="/checkup"
                    className="font-mono text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
                  >
                    Full Combined Checkup &amp; LAN CLI →
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* Free Web UI Tools Directory */}
          <section id="tools" className="border-b border-hair bg-surface/40">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                    Free Tools // No Login Required
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    Free domain, email &amp; security tools for business owners.
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                    Verify your own setup before calling anyone—check domain locks,
                    build SPF/DMARC records, grade SSL headers, or inspect a
                    suspicious email link safely in your browser.
                  </p>
                </div>
                <Link
                  href="/tools"
                  className="inline-flex items-center justify-center bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text shrink-0 self-start"
                >
                  Run Executive Summary &amp; Tools →
                </Link>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FREE_TOOLS.map((tool) => (
                  <Link
                    key={tool.code}
                    href={tool.href}
                    className="group flex flex-col justify-between border border-hair bg-paper p-5 transition-colors hover:border-accent"
                  >
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-accent-text">
                        {tool.code}
                      </span>
                      <h3 className="mt-2 font-display text-base font-bold text-ink group-hover:text-accent-text transition-colors">
                        {tool.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                        {tool.summary}
                      </p>
                    </div>
                    <span className="mt-4 font-mono text-xs text-mute group-hover:text-accent-text">
                      Open tool →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Three Pillars + Process Tree Diagram */}
          <section id="pillars" className="border-b border-hair">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Service Architecture
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Three core pillars spawned from one root.
                </h2>
                <p className="mt-3 text-base text-ink-secondary">
                  Built for small offices, independent clinics, law and
                  accounting practices, and regional trades along I-81.
                </p>
              </div>

              <div className="mt-8">
                <ProcessTreeDiagram />
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-3">
                {PILLARS.map((pillar) => (
                  <div
                    key={pillar.code}
                    className="flex flex-col border border-hair bg-surface p-6"
                  >
                    <span className="font-mono text-xs font-semibold text-accent-text">
                      {pillar.code}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-bold text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {pillar.summary}
                    </p>
                    <ul className="mt-5 space-y-2 border-t border-hair pt-4 text-sm text-ink-secondary">
                      {pillar.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-accent"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Third-party compliance readiness boundary */}
              <div className="mt-6 flex flex-col gap-3 border border-hair bg-surface px-5 py-4 text-sm text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-xs uppercase tracking-wider text-success-text font-semibold mr-2">
                    [SCOPE]
                  </span>
                  <strong className="font-semibold text-ink">
                    Technical Controls &amp; Third-Party Compliance Readiness:
                  </strong>{" "}
                  Through <code className="font-mono text-accent-text">proc0/sec</code>,
                  we deploy and document the technical controls required for
                  third-party compliance reviews (MFA, EDR/MDR, immutable backups,
                  patching) and complete the technical portions of vendor and
                  compliance questionnaires. We focus on practical technical
                  readiness and never claim 100% breach immunity.
                </div>
              </div>
            </div>
          </section>

          {/* Trust Pledge, Founder Accountability & Straight-Answer FAQ */}
          <TrustPledgeSection />

          {/* Pricing */}
          <section id="pricing" className="border-b border-hair">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                    Predictable Pricing
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    Flat-rate monthly care, no surprise hourly bills.
                  </h2>
                  <p className="mt-3 text-base text-ink-secondary">
                    Minimum managed IT retainer is{" "}
                    <span className="font-mono text-ink">$350/month</span> for
                    1–3 person shops so your monitoring, backups, and security
                    stack stay covered.
                  </p>
                </div>

                <div className="border border-accent/50 bg-surface px-4 py-3 text-sm">
                  <span className="font-mono text-xs uppercase tracking-wider text-accent-text block">
                    Entry Point // Init Checkup
                  </span>
                  <span className="text-ink-secondary">
                    Fixed-scope audit: <strong className="text-ink">Free – $150</strong>{" "}
                    (credited to Month 1)
                  </span>
                </div>
              </div>

              <div className="mt-10 grid gap-6 lg:grid-cols-3">
                {PLANS.map((plan) => (
                  <div
                    key={plan.name}
                    className={`flex flex-col border p-6 ${
                      plan.featured
                        ? "border-accent bg-surface"
                        : "border-hair bg-surface/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-ink">
                        {plan.name}
                      </h3>
                      {plan.featured && (
                        <span className="bg-accent px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-paper">
                          Most Common
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-semibold tracking-tight text-ink">
                        {plan.price}
                      </span>
                      <span className="font-mono text-xs text-mute">
                        {plan.unit}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-secondary">
                      {plan.audience}
                    </p>

                    <ul className="mt-6 flex-1 space-y-2.5 border-t border-hair pt-5 text-sm text-ink-secondary">
                      {plan.includes.map((line) => (
                        <li key={line} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="font-mono text-xs text-success-text font-semibold mt-0.5"
                          >
                            ✓
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>

                    <a
                      href="#contact"
                      className={`mt-6 inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold transition-colors ${
                        plan.featured
                          ? "bg-accent text-paper hover:bg-accent-text"
                          : "border border-hair bg-paper text-ink hover:border-mute"
                      }`}
                    >
                      Ask About {plan.name}
                    </a>
                  </div>
                ))}
              </div>

              <div className="mt-8 grid gap-4 border border-hair bg-surface p-5 text-sm sm:grid-cols-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-mute uppercase">
                    Non-Contract Hourly
                  </p>
                  <p className="mt-1 font-mono text-ink">
                    $95/hr North Country · $125/hr Syracuse
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-mute uppercase">
                    Hardware &amp; Printers
                  </p>
                  <p className="mt-1 text-ink-secondary">
                    Troubleshooting is covered; parts, toner &amp; replacement
                    gear are billed separately.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-mute uppercase">
                    I-81 Travel Policy
                  </p>
                  <p className="mt-1 text-ink-secondary">
                    Zero trip charge within 30 miles; $50 flat for long corridor
                    runs.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* How onboarding works + Interactive 10-Point Readiness Checklist */}
          <section id="process" className="border-b border-hair bg-surface/30">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Onboarding &amp; Checklist
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Keep the root tidy, and the child processes behave.
                </h2>
              </div>

              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="border border-hair bg-paper p-6"
                  >
                    <span className="inline-block border border-accent/40 bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-accent-text">
                      STEP {item.step}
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

              <ReadinessChecklist />
            </div>
          </section>

          {/* Recent Blog Guides */}
          <LatestGuidesSection />

          {/* Contact / Init Checkup */}
          <section id="contact">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Start Here
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Book an Init Checkup for your office.
                </h2>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Tell me a bit about your setup and what&apos;s been slowing
                  the team down. You&apos;ll get an honest, plain-English look
                  at what&apos;s solid and what needs fixing—even if you just
                  need a one-time cleanup.
                </p>

                <div className="mt-8 space-y-4 border-t border-hair pt-6 text-sm">
                  <div>
                    <span className="font-mono text-xs text-mute uppercase block">
                      Principal Engineer
                    </span>
                    <span className="text-ink">
                      Ethan Knowlton · Process Zero
                    </span>
                  </div>
                  <div>
                    <span className="font-mono text-xs text-mute uppercase block">
                      Service Corridor
                    </span>
                    <span className="text-ink">
                      I-81: Syracuse · Cicero · Oswego · Pulaski · Watertown ·
                      Fort Drum
                    </span>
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
                  <div>
                    <span className="font-mono text-xs text-mute uppercase block">
                      Response Commitment
                    </span>
                    <span className="text-ink-secondary">
                      Direct reply within 1 business day · No call centers
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <ContactForm />
              </div>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </CheckupProvider>
  );
}
