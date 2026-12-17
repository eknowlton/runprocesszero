"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import type { BlogPillar, BlogPostMeta } from "@/lib/blog";

const PILLAR_OPTIONS: {
  id: "all" | BlogPillar;
  label: string;
  description: string;
}[] = [
  { id: "all", label: "All Topics", description: "Everything from proc0/log" },
  {
    id: "proc0/sec",
    label: "proc0/sec",
    description: "Email auth, MFA, backups & compliance",
  },
  {
    id: "proc0/net",
    label: "proc0/net",
    description: "Office Wi-Fi, firewalls & hardware",
  },
  {
    id: "proc0/sys",
    label: "proc0/sys",
    description: "Domains, DNS, SSL & websites",
  },
];

function formatDateUtc(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function BlogIndexClient({
  posts,
  tags,
}: {
  posts: BlogPostMeta[];
  tags: { tag: string; count: number }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTag = searchParams.get("tag")?.trim() || "";

  const [pillar, setPillar] = useState<"all" | BlogPillar>("all");
  const [query, setQuery] = useState("");

  function selectTag(tag: string) {
    const next = activeTag.toLowerCase() === tag.toLowerCase() ? "" : tag;
    trackEvent("blog_filter", { filter_type: "tag", value: next || "all" });
    if (next) {
      router.replace(`/blog?tag=${encodeURIComponent(next)}`, {
        scroll: false,
      });
    } else {
      router.replace("/blog", { scroll: false });
    }
  }

  function selectPillar(next: "all" | BlogPillar) {
    setPillar(next);
    trackEvent("blog_filter", { filter_type: "pillar", value: next });
  }

  const q = query.trim().toLowerCase();
  const filteredPosts = posts.filter((post) => {
    if (pillar !== "all" && post.pillar !== pillar) return false;
    if (
      activeTag &&
      !post.tags.some((t) => t.toLowerCase() === activeTag.toLowerCase())
    ) {
      return false;
    }
    if (!q) return true;
    return (
      post.title.toLowerCase().includes(q) ||
      post.description.toLowerCase().includes(q) ||
      post.pillar.toLowerCase().includes(q) ||
      post.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const showFeaturedSpotlight =
    pillar === "all" && !activeTag && !query.trim() && posts.length > 1;
  const featuredPost = showFeaturedSpotlight
    ? posts.find((p) => p.featured) ?? posts[0]
    : null;
  const listPosts = featuredPost
    ? filteredPosts.filter((p) => p.slug !== featuredPost.slug)
    : filteredPosts;

  return (
    <div className="space-y-10">
      {/* Filter Controls */}
      <div className="border border-hair bg-surface p-4 sm:p-6 space-y-5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PILLAR_OPTIONS.map((opt) => {
            const isSelected = pillar === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectPillar(opt.id)}
                className={`border p-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "border-accent bg-accent text-paper"
                    : "border-hair bg-paper text-ink-secondary hover:border-mute hover:text-ink"
                }`}
              >
                <span className="block font-mono text-xs font-semibold">
                  {opt.label}
                </span>
                <span
                  className={`mt-1 block text-xs ${
                    isSelected ? "text-paper/85" : "text-mute"
                  }`}
                >
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-mute mr-1">
              Tags:
            </span>
            {tags.map((t) => {
              const isSelected =
                activeTag.toLowerCase() === t.tag.toLowerCase();
              return (
                <button
                  key={t.tag}
                  type="button"
                  onClick={() => selectTag(t.tag)}
                  className={`border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "border-accent bg-accent/15 text-accent-text font-semibold"
                      : "border-hair bg-paper text-ink-secondary hover:border-mute hover:text-ink"
                  }`}
                >
                  #{t.tag}{" "}
                  <span className="text-mute">({t.count})</span>
                </button>
              );
            })}
            {activeTag && (
              <button
                type="button"
                onClick={() => selectTag(activeTag)}
                className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent cursor-pointer ml-1"
              >
                Clear tag
              </button>
            )}
          </div>

          <div className="w-full lg:w-72 shrink-0">
            <label htmlFor="blog-search" className="sr-only">
              Search articles
            </label>
            <input
              id="blog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides (e.g. DMARC, Wi-Fi)..."
              className="w-full border border-hair bg-paper px-3.5 py-2 font-mono text-xs text-ink placeholder:text-mute/70 focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Featured Article */}
      {featuredPost && (
        <article className="border border-accent/50 bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <span className="bg-accent px-2 py-0.5 font-semibold uppercase text-paper">
              Featured Guide
            </span>
            <span className="border border-hair bg-paper px-2 py-0.5 text-accent-text">
              {featuredPost.pillar}
            </span>
            <time dateTime={featuredPost.date} className="text-mute">
              {formatDateUtc(featuredPost.date)}
            </time>
            <span className="text-mute">·</span>
            <span className="text-mute">
              {featuredPost.readingTimeMinutes} min read
            </span>
          </div>

          <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            <Link
              href={`/blog/${featuredPost.slug}`}
              onClick={() =>
                trackEvent("blog_post_click", {
                  slug: featuredPost.slug,
                  source: "featured",
                })
              }
              className="hover:text-accent-text transition-colors"
            >
              {featuredPost.title}
            </Link>
          </h2>

          <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-secondary">
            {featuredPost.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-hair pt-5">
            <div className="flex flex-wrap gap-2">
              {featuredPost.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => selectTag(tag)}
                  className="border border-hair bg-paper px-2.5 py-1 font-mono text-[11px] text-mute hover:border-mute hover:text-ink cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
            <Link
              href={`/blog/${featuredPost.slug}`}
              onClick={() =>
                trackEvent("blog_post_click", {
                  slug: featuredPost.slug,
                  source: "featured",
                })
              }
              className="inline-flex items-center justify-center bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
            >
              Read Guide →
            </Link>
          </div>
        </article>
      )}

      {/* Article Grid */}
      {filteredPosts.length === 0 ? (
        <div className="border border-hair bg-surface p-8 text-center space-y-3">
          <p className="font-mono text-sm text-ink">
            No articles matched your filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setPillar("all");
              setQuery("");
              if (activeTag) selectTag(activeTag);
            }}
            className="border border-hair bg-paper px-4 py-2 font-mono text-xs text-accent-text hover:border-accent cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {listPosts.map((post) => (
            <article
              key={post.slug}
              className="flex flex-col justify-between border border-hair bg-surface p-6 transition-colors hover:border-accent/60"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
                  <span className="border border-hair bg-paper px-2 py-0.5 text-accent-text">
                    {post.pillar}
                  </span>
                  <time dateTime={post.date} className="text-mute">
                    {formatDateUtc(post.date)}
                  </time>
                  <span className="text-mute">·</span>
                  <span className="text-mute">
                    {post.readingTimeMinutes} min read
                  </span>
                </div>

                <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-ink">
                  <Link
                    href={`/blog/${post.slug}`}
                    onClick={() =>
                      trackEvent("blog_post_click", {
                        slug: post.slug,
                        source: "index_grid",
                      })
                    }
                    className="hover:text-accent-text transition-colors"
                  >
                    {post.title}
                  </Link>
                </h2>

                <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                  {post.description}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hair pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {post.tags.slice(0, 3).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => selectTag(tag)}
                      className="border border-hair bg-paper px-2 py-0.5 font-mono text-[11px] text-mute hover:border-mute hover:text-ink cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
                <Link
                  href={`/blog/${post.slug}`}
                  onClick={() =>
                    trackEvent("blog_post_click", {
                      slug: post.slug,
                      source: "index_grid",
                    })
                  }
                  className="font-mono text-xs font-semibold text-accent-text hover:underline"
                >
                  Read article →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
