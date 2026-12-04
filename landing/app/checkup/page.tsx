import type { Metadata } from "next";
import Link from "next/link";
import { CheckupToolkit } from "@/components/CheckupToolkit";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Self-Check Tools — Process Zero (proc0)",
  description:
    "Run live checks on your business email, website, DNS, and office network readiness—plus download our zero-dependency local office audit script.",
};

export default function CheckupPage() {
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <SiteHeader ctaHref="/#contact" ctaLabel="Book Init Checkup" />

      <main className="flex-1">
        <section className="border-b border-hair">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-3xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Process Zero // Business Readiness Toolkit
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  Check your email, website, and office network yourself.
                </h1>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Run a real-time inspection on your business domain, grab our
                  offline-safe office network audit script, or score your
                  internal M365 and backup posture—no account or sales call
                  required.
                </p>
              </div>

              <Link
                href="/"
                className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text"
              >
                ← Back to Process Zero
              </Link>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <CheckupToolkit />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
