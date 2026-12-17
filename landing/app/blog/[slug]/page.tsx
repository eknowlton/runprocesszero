import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogShareButton } from "@/components/blog/BlogShareButton";
import { MarkdownContent } from "@/components/blog/MarkdownContent";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  formatBlogDate,
  getAllPostMetas,
  getAllSlugs,
  getPostBySlug,
  getRelatedPosts,
} from "@/lib/blog";
import { SITE_DOMAIN, SITE_URL } from "@/lib/site-config";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) {
    return { title: "Article Not Found — Process Zero (proc0)" };
  }

  const url = `${SITE_URL}/blog/${post.slug}`;
  return {
    title: `${post.title} — Process Zero (proc0)`,
    description: post.description,
    authors: [{ name: post.author }],
    keywords: post.tags,
    alternates: {
      canonical: post.canonicalUrl || url,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      url,
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.updated || post.date,
      authors: [post.author],
      tags: post.tags,
      siteName: "Process Zero (proc0)",
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const allPosts = getAllPostMetas();
  const currentIndex = allPosts.findIndex((p) => p.slug === post.slug);
  const newerPost = currentIndex > 0 ? allPosts[currentIndex - 1] : null;
  const olderPost =
    currentIndex >= 0 && currentIndex < allPosts.length - 1
      ? allPosts[currentIndex + 1]
      : null;
  const relatedPosts = getRelatedPosts(post, 3);
  const articleUrl = `${SITE_URL}/blog/${post.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: post.title,
        description: post.description,
        datePublished: post.date,
        dateModified: post.updated || post.date,
        author: {
          "@type": "Person",
          name: post.author,
          url: SITE_URL,
        },
        publisher: {
          "@type": "Organization",
          name: "Process Zero (proc0)",
          url: SITE_URL,
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": articleUrl,
        },
        keywords: post.tags.join(", "),
        wordCount: post.wordCount,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: `${SITE_URL}/blog`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: post.title,
            item: articleUrl,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <SiteHeader ctaHref="/#contact" ctaLabel="Book Init Checkup" />

      <main className="flex-1">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Article Header */}
        <section className="border-b border-hair">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 font-mono text-xs text-mute"
            >
              <Link href="/" className="hover:text-accent-text">
                Home
              </Link>
              <span>/</span>
              <Link href="/blog" className="hover:text-accent-text">
                Blog
              </Link>
              <span>/</span>
              <span className="text-ink-secondary truncate max-w-xs sm:max-w-md">
                {post.title}
              </span>
            </nav>

            <div className="mt-6 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
                <span className="border border-accent/40 bg-surface px-2.5 py-0.5 font-semibold text-accent-text">
                  {post.pillar}
                </span>
                <time dateTime={post.date} className="text-mute">
                  Published {formatBlogDate(post.date)}
                </time>
                {post.updated && post.updated !== post.date && (
                  <>
                    <span className="text-mute">·</span>
                    <time dateTime={post.updated} className="text-mute">
                      Updated {formatBlogDate(post.updated)}
                    </time>
                  </>
                )}
                <span className="text-mute">·</span>
                <span className="text-mute">
                  {post.readingTimeMinutes} min read
                </span>
              </div>

              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.65rem] lg:leading-[1.15]">
                {post.title}
              </h1>

              <p className="mt-4 text-lg leading-relaxed text-ink-secondary">
                {post.description}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-hair pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-ink">
                    By {post.author}
                  </span>
                  <span className="text-mute">·</span>
                  {post.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/blog?tag=${encodeURIComponent(tag)}`}
                      className="border border-hair bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-secondary hover:border-accent hover:text-accent-text"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
                <BlogShareButton url={articleUrl} slug={post.slug} />
              </div>
            </div>
          </div>
        </section>

        {/* Body + Sidebar TOC / Tool CTA */}
        <section className="py-10 sm:py-14">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <article className="lg:col-span-8 min-w-0">
              <div className="max-w-[68ch]">
                <MarkdownContent blocks={post.parsed.blocks} />
              </div>

              {/* Author + Init Checkup CTA */}
              <div className="mt-12 border border-accent/40 bg-surface p-6 sm:p-8 space-y-4">
                <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                  Need a Hand With This? // Process Zero ({SITE_DOMAIN})
                </p>
                <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
                  Get a plain-English Init Checkup for your office.
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  Written by <strong className="text-ink">{post.author}</strong>{" "}
                  — solo engineer serving 5–50 seat businesses along the I-81
                  corridor (Syracuse, Oswego, Pulaski, Watertown &amp; Fort
                  Drum). Month-to-month terms, client-owned domains and accounts,
                  zero call centers.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    href="/#contact"
                    className="inline-flex items-center justify-center bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
                  >
                    Book Init Checkup →
                  </Link>
                  <Link
                    href={post.relatedTool || "/tools"}
                    className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-mute"
                  >
                    {post.relatedToolLabel || "Try Free Security Tools"}
                  </Link>
                </div>
              </div>

              {/* Previous / Next Post Navigation */}
              {(newerPost || olderPost) && (
                <nav
                  aria-label="Article navigation"
                  className="mt-10 grid gap-4 border-t border-hair pt-8 sm:grid-cols-2"
                >
                  {newerPost ? (
                    <Link
                      href={`/blog/${newerPost.slug}`}
                      className="border border-hair bg-surface p-4 transition-colors hover:border-accent"
                    >
                      <span className="block font-mono text-[11px] uppercase text-mute">
                        ← Newer Guide
                      </span>
                      <span className="mt-1 block font-display text-sm font-bold text-ink">
                        {newerPost.title}
                      </span>
                    </Link>
                  ) : (
                    <div />
                  )}
                  {olderPost && (
                    <Link
                      href={`/blog/${olderPost.slug}`}
                      className="border border-hair bg-surface p-4 text-left sm:text-right transition-colors hover:border-accent"
                    >
                      <span className="block font-mono text-[11px] uppercase text-mute">
                        Older Guide →
                      </span>
                      <span className="mt-1 block font-display text-sm font-bold text-ink">
                        {olderPost.title}
                      </span>
                    </Link>
                  )}
                </nav>
              )}
            </article>

            {/* Sidebar */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="lg:sticky lg:top-24 space-y-6">
                {post.parsed.headings.length > 0 && (
                  <div className="border border-hair bg-surface p-5">
                    <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                      On This Page
                    </p>
                    <ul className="mt-3 space-y-2 text-sm">
                      {post.parsed.headings.map((heading) => (
                        <li
                          key={heading.id}
                          className={heading.level === 3 ? "pl-3" : ""}
                        >
                          <a
                            href={`#${heading.id}`}
                            className="block text-ink-secondary hover:text-accent-text transition-colors leading-snug"
                          >
                            {heading.text}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="border border-hair bg-surface p-5 space-y-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                    Free Self-Check Tool
                  </p>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    Test your business domain, email spoofing protection, or
                    SSL headers live—no login or sales call required.
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <Link
                      href={post.relatedTool || "/tools"}
                      className="inline-flex items-center justify-center bg-accent px-4 py-2 text-xs font-semibold text-paper hover:bg-accent-text"
                    >
                      {post.relatedToolLabel || "Open Free Tools Hub"} →
                    </Link>
                    <Link
                      href="/checkup"
                      className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2 text-xs font-medium text-ink hover:border-mute"
                    >
                      Run Combined Checkup
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <section className="border-t border-hair bg-surface/30 py-12 sm:py-16">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
                    Keep Reading
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-ink">
                    More guides for small-business teams
                  </h2>
                </div>
                <Link
                  href="/blog"
                  className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
                >
                  Browse all articles →
                </Link>
              </div>

              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {relatedPosts.map((rel) => (
                  <article
                    key={rel.slug}
                    className="flex flex-col justify-between border border-hair bg-paper p-5 hover:border-accent/60 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-mute">
                        <span className="text-accent-text">{rel.pillar}</span>
                        <span>·</span>
                        <span>{rel.readingTimeMinutes} min</span>
                      </div>
                      <h3 className="mt-2.5 font-display text-base font-bold text-ink">
                        <Link
                          href={`/blog/${rel.slug}`}
                          className="hover:text-accent-text transition-colors"
                        >
                          {rel.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                        {rel.description}
                      </p>
                    </div>
                    <Link
                      href={`/blog/${rel.slug}`}
                      className="mt-4 inline-block font-mono text-xs font-semibold text-accent-text hover:underline"
                    >
                      Read guide →
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
