import type { Metadata } from "next";
import Link from "next/link";
import { CheckupToolkit } from "@/components/CheckupToolkit";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Executive Summary & Checkup — Process Zero (proc0)",
  description:
    "Start with a plain-English Executive Summary, then run deeper checks on your business email, website, DNS, and office network readiness.",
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
                  Start with a plain-English security summary.
                </h1>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Get the free Executive Summary first, then dig into deeper
                  checks for your domain, email, website, and office network.
                  No account or sales call required.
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
