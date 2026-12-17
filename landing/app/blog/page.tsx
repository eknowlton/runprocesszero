import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BlogIndexClient } from "@/components/blog/BlogIndexClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAllPostMetas, getAllTags } from "@/lib/blog";
import { SITE_URL } from "@/lib/site-config";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Blog & Field Notes — Process Zero (proc0)",
  description:
    "Plain-English guides on small-business cybersecurity, email spoofing protection (SPF/DKIM/DMARC), office networking, compliance readiness, and websites along the I-81 corridor.",
  alternates: {
    canonical: `${SITE_URL}/blog`,
  },
  openGraph: {
    title: "Blog & Field Notes — Process Zero (proc0)",
    description:
      "Plain-English IT, cybersecurity, and website guides for 5–50 seat businesses in Central and Northern New York.",
    url: `${SITE_URL}/blog`,
    type: "website",
  },
};

export default function BlogIndexPage() {
  const posts = getAllPostMetas();
  const tags = getAllTags();

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <SiteHeader ctaHref="/#contact" ctaLabel="Book Init Checkup" />

      <main className="flex-1">
        <section className="border-b border-hair">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="max-w-3xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Process Zero // proc0/log — Field Notes &amp; Guides
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  Plain-English IT, security &amp; website guides for small offices.
                </h1>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                  Practical checklists, real-world fixes, and explanations written
                  for business owners and office managers along the I-81 corridor—no
                  scare tactics or buzzword fluff.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/tools"
                  className="border border-hair bg-surface px-3.5 py-2 font-mono text-xs text-accent-text hover:border-accent"
                >
                  Free Security Tools →
                </Link>
                <a
                  href="/blog/rss.xml"
                  className="border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-mute hover:border-mute hover:text-ink"
                >
                  RSS Feed
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="py-10 sm:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <Suspense
              fallback={
                <div className="border border-hair bg-surface p-8 font-mono text-xs text-mute">
                  Loading articles...
                </div>
              }
            >
              <BlogIndexClient posts={posts} tags={tags} />
            </Suspense>

            {/* Bottom Conversion Banner */}
            <div className="border border-hair bg-surface p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Put This Into Practice // Zero Sales Pressure
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-ink sm:text-2xl">
                  Want to see where your own domain and office stand today?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  Run our free public Executive Summary in 10 seconds, or book a
                  plain-English Init Checkup with Ethan Knowlton.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  href="/tools"
                  className="border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:border-mute"
                >
                  Run Free Domain Check
                </Link>
                <Link
                  href="/#contact"
                  className="bg-accent px-5 py-2.5 text-sm font-semibold text-paper hover:bg-accent-text"
                >
                  Book Init Checkup →
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
