import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ToolsHubClient } from "@/components/ToolsHubClient";

export const metadata: Metadata = {
  title: "Free Business Security Tools — Process Zero (proc0)",
  description:
    "Free web tools for small business owners: domain ownership & transfer lock check, email spoofing & SPF/DMARC builder, SSL & security headers grader, phishing link reader, and passphrase generator.",
};

export default function ToolsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <SiteHeader ctaHref="/#contact" ctaLabel="Book Init Checkup" />

      <main className="flex-1">
        <section className="border-b border-hair">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-3xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Process Zero // Free Business Security Utilities
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  Free domain, email &amp; security tools—no login required.
                </h1>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Built for business owners along the I-81 corridor who want
                  straight answers about their domain registrar, email spoofing
                  protection, SSL headers, suspicious links, and office readiness.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/checkup"
                  className="border border-hair bg-surface px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent"
                >
                  All-in-One Checkup →
                </Link>
                <Link
                  href="/"
                  className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text"
                >
                  ← Home
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-10 sm:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Suspense
              fallback={
                <div className="border border-hair bg-surface p-8 font-mono text-xs text-mute">
                  Loading security tools...
                </div>
              }
            >
              <ToolsHubClient />
            </Suspense>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
