import { PidZeroMark } from "@/components/PidZeroMark";

const PLEDGES = [
  {
    code: "01 / OWNERSHIP",
    title: "Your company owns 100% of its accounts.",
    detail:
      "Your domain registrar, DNS, Microsoft 365 / Google Workspace admin, and cloud backups stay registered in your legal business name. We never hold a client's domain or keys hostage.",
  },
  {
    code: "02 / NO LOCK-IN",
    title: "Month-to-month terms. Zero 3-year traps.",
    detail:
      "Big MSPs lock small shops into 36-month auto-renewals so they don't have to earn your business every month. With proc0, leave anytime with 30 days' notice and a clean handoff.",
  },
  {
    code: "03 / BREAK-GLASS",
    title: "Sealed emergency continuity binder.",
    detail:
      "Every retainer office receives an updated physical and encrypted handoff sheet—network map, ISP account, firewall, and admin break-glass access—so you are never stranded.",
  },
  {
    code: "04 / 24/7 BACKING",
    title: "One local engineer, backed by 24/7 SOC.",
    detail:
      "You get one neighbor along I-81 who knows your staff by name, paired with 24/7 human-staffed MDR threat monitoring and automated immutable backups that never take a sick day.",
  },
];

const FAQS = [
  {
    q: "What happens if Ethan is sick, on vacation, or helping another office?",
    a: "Monitoring never pauses: endpoints are watched 24/7 by our MDR security operations stack, and cloud backups run automatically. For routine support, you get clear response expectations (within 1 business day, same-day triage for work-stopping outages), and your sealed break-glass binder ensures your office always retains full administrative control.",
  },
  {
    q: "We already got burned by a web guy or MSP holding our domain. How do we start safely?",
    a: "Step one of an Init Checkup is verifying who actually holds your registrar and Microsoft 365 global admin. Before we touch anything ongoing, we move ownership squarely into an account controlled by your business leadership.",
  },
  {
    q: "Do we have to sign a monthly retainer just to get an Init Checkup or cleanup?",
    a: "No. You can book a standalone Init Checkup or a fixed-scope cleanup project (MFA rollout, firewall/Wi-Fi cleanup, website rescue) at hourly or project rates with zero pressure to join a monthly plan.",
  },
  {
    q: "Can you help with third-party compliance questionnaires and security audits?",
    a: "Yes. Through proc0/sec, we put MFA, EDR/MDR, immutable backups, patching, and SPF/DMARC in place and help complete the technical portions of third-party compliance reviews and vendor security questionnaires.",
  },
];

export function TrustPledgeSection() {
  return (
    <section id="trust" className="border-b border-hair bg-surface/40">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        {/* Founder Accountability Block */}
        <div className="grid gap-8 border border-hair bg-paper p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
              Accountable Local Leadership // Solo-Operated by Design
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Ethan Knowlton — Principal Systems Engineer
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Small businesses shouldn&apos;t have to hand admin keys to an
              anonymous helpdesk queue or guess who is touching their server.{" "}
              <strong className="font-semibold text-ink">Process Zero</strong>{" "}
              is intentionally operated by one accountable systems engineer
              serving the I-81 corridor from Syracuse through Oswego, Watertown,
              and Fort Drum. When something needs fixing, you know exactly who
              is responsible—and we document everything so you are never
              dependent on us to keep the lights on.
            </p>
          </div>

          <div className="lg:col-span-4 border border-hair bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-xs uppercase tracking-wider text-mute">
                Operating Commitments
              </p>
              <PidZeroMark size="xs" />
            </div>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3 border-b border-hair pb-2">
                <dt className="font-mono text-xs text-mute">CONTRACT TERM</dt>
                <dd className="font-mono text-success-text">Month-to-Month</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-hair pb-2">
                <dt className="font-mono text-xs text-mute">DOMAIN / M365</dt>
                <dd className="font-mono text-ink">100% Client-Owned</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-hair pb-2">
                <dt className="font-mono text-xs text-mute">OUTAGE TRIAGE</dt>
                <dd className="font-mono text-ink">Same Business Day</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-mono text-xs text-mute">INQUIRY REPLY</dt>
                <dd className="font-mono text-ink">&lt; 1 Business Day</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* 4 Ownership & Trust Pledges */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PLEDGES.map((pledge) => (
            <div key={pledge.code} className="border border-hair bg-paper p-5">
              <p className="font-mono text-xs font-semibold text-accent-text">
                {pledge.code}
              </p>
              <h3 className="mt-2 font-display text-base font-bold text-ink">
                {pledge.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                {pledge.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Plain-English FAQ */}
        <div className="mt-10 border border-hair bg-paper p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
            Straight Answers // Common Owner Questions
          </p>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="border-t border-hair pt-4">
                <h3 className="font-display text-base font-semibold text-ink">
                  {item.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
