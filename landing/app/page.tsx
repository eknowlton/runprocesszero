import { ContactForm } from "@/components/ContactForm";
import { LogoMark } from "@/components/LogoMark";
import { ProcessTreeDiagram } from "@/components/ProcessTreeDiagram";

const PILLARS = [
  {
    code: "proc0/sec",
    title: "Cybersecurity & Insurance Readiness",
    summary:
      "Sensible guardrails that keep threats out without locking your team out—plus the exact controls commercial insurance carriers now require.",
    items: [
      "MFA across Microsoft 365 & Google Workspace",
      "Managed EDR/MDR endpoint monitoring",
      "Immutable M365 & off-site server backups",
      "SPF, DKIM, DMARC & underwriting forms",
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
    price: "$125",
    unit: "/ user / mo",
    audience: "Best for 5–15 seat offices needing steady remote IT & security.",
    featured: false,
    includes: [
      "Remote helpdesk during business hours",
      "24/7 RMM monitoring & automated patching",
      "Managed EDR antivirus & M365 email security",
      "Firewall & network uptime monitoring",
    ],
  },
  {
    name: "All-Inclusive",
    price: "$160",
    unit: "/ user / mo",
    audience: "The standard setup for Syracuse & North Country SMBs.",
    featured: true,
    includes: [
      "Everything in Essentials",
      "On-site support (PCs, printers, network gear)",
      "24/7 MDR monitoring + M365 cloud backups",
      "Cyber insurance readiness & carrier forms",
      "Company website hosting, SSL & minor edits",
    ],
  },
  {
    name: "Web & Sys Retainer",
    price: "$175–$350",
    unit: "/ mo",
    audience: "Standalone website, hosting & DNS care if IT is already covered.",
    featured: false,
    includes: [
      "Managed hosting, SSL & uptime monitoring",
      "Daily off-site backups & security patching",
      "1–2 hours/mo of content & site updates",
      "New small-business websites from $2,500+",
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

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Top utility strip */}
      <div className="border-b border-hair bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 font-mono text-xs text-mute sm:px-6">
          <span>I-81 CORRIDOR · SYRACUSE — WATERTOWN — FORT DRUM</span>
          <span className="hidden sm:inline">
            NO ORPHANED SERVERS · NO ZOMBIE TICKETS
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-hair bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#" className="flex items-center gap-3">
            <LogoMark size={34} />
            <div className="leading-none">
              <span className="block font-mono text-lg font-semibold tracking-tight text-ink">
                proc<span className="text-accent">0</span>
              </span>
              <span className="block font-mono text-[10px] tracking-widest text-mute uppercase">
                Process Zero
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-secondary md:flex">
            <a href="#pillars" className="hover:text-accent-text transition-colors">
              Pillars
            </a>
            <a href="#pricing" className="hover:text-accent-text transition-colors">
              Pricing
            </a>
            <a href="#process" className="hover:text-accent-text transition-colors">
              Init Checkup
            </a>
            <a href="#contact" className="hover:text-accent-text transition-colors">
              Contact
            </a>
          </nav>

          <a
            href="#contact"
            className="inline-flex items-center justify-center bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
          >
            Book Init Checkup
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero: Answer-first compact split + giant proc0 emphasis numeral */}
        <section className="border-b border-hair">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                Process Zero // runprocesszero.com
              </p>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.08]">
                Good tech starts from the ground up. Great tech starts at zero.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                Friendly support, serious security, and networks that actually
                behave. <strong className="font-semibold text-ink">Process Zero</strong>{" "}
                gives 5–50 person businesses between Syracuse and Watertown one
                direct engineer for office IT, cyber insurance readiness, and
                your company website—without ticket queues or executive payroll.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#contact"
                  className="inline-flex items-center justify-center bg-accent px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
                >
                  Schedule an Init Checkup
                </a>
                <a
                  href="#pricing"
                  className="inline-flex items-center justify-center border border-hair bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-mute"
                >
                  View Flat-Rate Pricing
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
                    <p className="mt-1 font-mono text-xs text-mute">
                      pid:0 · root process // 1 operator
                    </p>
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
                    <dt className="font-mono text-xs text-mute">RETAINERS</dt>
                    <dd className="text-right font-mono text-ink">
                      From $125/user/mo ($500/mo floor)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="font-mono text-xs text-mute">HOURLY</dt>
                    <dd className="text-right font-mono text-ink">
                      $115/hr NNY · $145/hr SYR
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
                  In Linux, the kernel starts one foundational process and every
                  service downstream spawns from it. When that first layer is
                  messy, everything inherits the headache. The same is true in a
                  20-person office.
                </p>
              </div>

              <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
                <div className="border border-hair bg-paper p-4">
                  <p className="font-mono text-xs font-semibold text-accent-text">
                    01 / HUMAN FIRST
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    Plain English over coffee—no jargon, no condescending
                    lecturing, and one direct phone line when something breaks.
                  </p>
                </div>
                <div className="border border-hair bg-paper p-4">
                  <p className="font-mono text-xs font-semibold text-accent-text">
                    02 / SAFE BY DEFAULT
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    MFA, EDR, and backups that keep threats out without turning
                    every workday login into an obstacle course.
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
                Built for small offices, independent clinics, law and accounting
                practices, and regional trades along I-81.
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

            {/* Cyber Insurance Readiness boundary */}
            <div className="mt-6 border border-hair bg-surface px-5 py-4 text-sm text-ink-secondary">
              <span className="font-mono text-xs uppercase tracking-wider text-success-text font-semibold mr-2">
                [BOUNDARY]
              </span>
              <strong className="font-semibold text-ink">
                Cyber Insurance Readiness, Not Policy Brokerage:
              </strong>{" "}
              Through <code className="font-mono text-accent-text">proc0/sec</code>,
              we deploy the technical controls insurance carriers ask for (MFA,
              EDR/MDR, immutable backups, patching) and fill out the technical
              portions of underwriting questionnaires. We are not an insurance
              broker and never claim 100% breach immunity—we partner cleanly
              with your commercial agent.
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-b border-hair bg-surface/40">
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
                  <span className="font-mono text-ink">$500/month</span> for
                  1–4 person shops so your monitoring, security stack, and
                  response time stay covered.
                </p>
              </div>

              <div className="border border-accent/50 bg-paper px-4 py-3 text-sm">
                <span className="font-mono text-xs uppercase tracking-wider text-accent-text block">
                  Entry Point // Init Checkup
                </span>
                <span className="text-ink-secondary">
                  Fixed-scope audit: <strong className="text-ink">Free – $250</strong>{" "}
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
                      ? "border-accent bg-paper"
                      : "border-hair bg-surface"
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

            <div className="mt-8 grid gap-4 border border-hair bg-paper p-5 text-sm sm:grid-cols-3">
              <div>
                <p className="font-mono text-xs font-semibold text-mute uppercase">
                  Non-Contract Hourly
                </p>
                <p className="mt-1 font-mono text-ink">
                  $115/hr North Country · $145/hr Syracuse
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
                  Zero trip charge within 30 miles; flat $50–$75 for long
                  corridor runs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How onboarding works */}
        <section id="process" className="border-b border-hair">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                Onboarding
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Keep the root tidy, and the child processes behave.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="border border-hair bg-surface p-6"
                >
                  <span className="inline-block border border-accent/40 bg-paper px-2 py-0.5 font-mono text-xs font-semibold text-accent-text">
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
          </div>
        </section>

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
                Tell me a bit about your setup and what&apos;s been slowing the
                team down. You&apos;ll get an honest, plain-English look at
                what&apos;s solid and what needs fixing—even if you just need a
                one-time cleanup.
              </p>

              <div className="mt-8 space-y-4 border-t border-hair pt-6 text-sm">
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
                    href="mailto:hello@runprocesszero.com"
                    className="font-mono text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
                  >
                    hello@runprocesszero.com
                  </a>
                </div>
                <div>
                  <span className="font-mono text-xs text-mute uppercase block">
                    Direct Phone
                  </span>
                  <span className="font-mono text-ink">(315) 555-0140</span>
                  <span className="ml-2 text-xs text-mute">
                    (replace with your Google Voice / VoIP line)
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

      {/* Footer */}
      <footer className="border-t border-hair bg-paper">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-ink">
              proc<span className="text-accent">0</span>
            </span>
            <span className="font-mono text-xs text-mute">
              Process Zero · runprocesszero.com
            </span>
          </div>
          <p className="font-mono text-xs text-mute">
            Because everything else is just a child process. Start clean. Fork
            responsibly.
          </p>
        </div>
      </footer>
    </div>
  );
}
