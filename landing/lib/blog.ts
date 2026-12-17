import fs from "node:fs";
import path from "node:path";
import { parseMarkdown, type ParsedMarkdown } from "@/lib/markdown";

export type BlogPillar = "proc0/sec" | "proc0/net" | "proc0/sys";

export interface BlogPostMeta {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated?: string;
  author: string;
  pillar: BlogPillar;
  tags: string[];
  featured: boolean;
  draft: boolean;
  readingTimeMinutes: number;
  wordCount: number;
  relatedTool?: string;
  relatedToolLabel?: string;
  canonicalUrl?: string;
}

export interface BlogPost extends BlogPostMeta {
  content: string;
  parsed: ParsedMarkdown;
}

const BLOG_DIR = path.join(process.cwd(), "content", "blog");

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw: string): {
  data: Record<string, string | boolean | string[]>;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { data: {}, body: normalized };
  }

  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { data: {}, body: normalized };
  }

  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const data: Record<string, string | boolean | string[]> = {};
  const lines = yamlBlock.split("\n");

  let activeArrayKey: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (activeArrayKey && trimmed.startsWith("- ")) {
      const existing = data[activeArrayKey];
      const list = Array.isArray(existing) ? existing : [];
      const item = stripQuotes(trimmed.slice(2));
      if (item) list.push(item);
      data[activeArrayKey] = list;
      continue;
    }

    const kvMatch = /^([a-zA-Z0-9_]+):\s*(.*)$/.exec(line);
    if (!kvMatch) {
      activeArrayKey = null;
      continue;
    }

    const key = kvMatch[1];
    const rawVal = kvMatch[2].trim();

    if (!rawVal) {
      activeArrayKey = key;
      data[key] = [];
      continue;
    }

    activeArrayKey = null;

    if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
      const inner = rawVal.slice(1, -1).trim();
      data[key] = inner
        ? inner
            .split(",")
            .map((part) => stripQuotes(part))
            .filter(Boolean)
        : [];
      continue;
    }

    if (rawVal === "true") {
      data[key] = true;
      continue;
    }
    if (rawVal === "false") {
      data[key] = false;
      continue;
    }

    data[key] = stripQuotes(rawVal);
  }

  return { data, body };
}

function asString(
  val: string | boolean | string[] | undefined,
  fallback = ""
): string {
  return typeof val === "string" ? val : fallback;
}

function asPillar(val: string | boolean | string[] | undefined): BlogPillar {
  if (val === "proc0/sec" || val === "proc0/net" || val === "proc0/sys") {
    return val;
  }
  return "proc0/sec";
}

function asTags(val: string | boolean | string[] | undefined): string[] {
  if (Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim()) {
    return val
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function computeReadingStats(markdown: string): {
  wordCount: number;
  readingTimeMinutes: number;
} {
  const words = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/[#>*_\[\]()|`-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const wordCount = words.length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  return { wordCount, readingTimeMinutes };
}

function readPostFile(filename: string): BlogPost | null {
  const fullPath = path.join(BLOG_DIR, filename);
  const raw = fs.readFileSync(fullPath, "utf8");
  const { data, body } = parseFrontmatter(raw);

  const defaultSlug = filename.replace(/\.md$/i, "");
  const slug = asString(data.slug, defaultSlug)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const title = asString(data.title, defaultSlug);
  const description = asString(data.description, "");
  const date = asString(data.date, "2026-12-01");
  const updated = asString(data.updated) || undefined;
  const author = asString(data.author, "Ethan Knowlton");
  const pillar = asPillar(data.pillar);
  const tags = asTags(data.tags);
  const featured = data.featured === true;
  const draft = data.draft === true;
  const relatedTool = asString(data.relatedTool) || undefined;
  const relatedToolLabel = asString(data.relatedToolLabel) || undefined;
  const canonicalUrl = asString(data.canonicalUrl) || undefined;

  const { wordCount, readingTimeMinutes } = computeReadingStats(body);
  const parsed = parseMarkdown(body);

  return {
    slug,
    title,
    description,
    date,
    updated,
    author,
    pillar,
    tags,
    featured,
    draft,
    readingTimeMinutes,
    wordCount,
    relatedTool,
    relatedToolLabel,
    canonicalUrl,
    content: body,
    parsed,
  };
}

export function getAllPosts(options?: { includeDrafts?: boolean }): BlogPost[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const includeDrafts = options?.includeDrafts ?? false;

  const files = fs
    .readdirSync(BLOG_DIR)
    .filter(
      (name) =>
        name.toLowerCase().endsWith(".md") &&
        name.toLowerCase() !== "readme.md"
    );

  const posts = files
    .map(readPostFile)
    .filter((post): post is BlogPost => Boolean(post))
    .filter((post) => includeDrafts || !post.draft);

  return posts.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return a.slug.localeCompare(b.slug);
  });
}

export function getAllPostMetas(options?: {
  includeDrafts?: boolean;
}): BlogPostMeta[] {
  return getAllPosts(options).map((post) => ({
    slug: post.slug,
    title: post.title,
    description: post.description,
    date: post.date,
    updated: post.updated,
    author: post.author,
    pillar: post.pillar,
    tags: post.tags,
    featured: post.featured,
    draft: post.draft,
    readingTimeMinutes: post.readingTimeMinutes,
    wordCount: post.wordCount,
    relatedTool: post.relatedTool,
    relatedToolLabel: post.relatedToolLabel,
    canonicalUrl: post.canonicalUrl,
  }));
}

export function getPostBySlug(slug: string): BlogPost | null {
  const posts = getAllPosts();
  return posts.find((post) => post.slug === slug) ?? null;
}

export function getAllSlugs(): string[] {
  return getAllPosts().map((post) => post.slug);
}

export function getAllTags(): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of getAllPosts()) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function getRelatedPosts(
  current: BlogPostMeta,
  limit = 3
): BlogPostMeta[] {
  const others = getAllPostMetas().filter((p) => p.slug !== current.slug);
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));

  return others
    .map((candidate) => {
      let score = candidate.pillar === current.pillar ? 2 : 0;
      for (const t of candidate.tags) {
        if (currentTags.has(t.toLowerCase())) score += 3;
      }
      return { candidate, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score || b.candidate.date.localeCompare(a.candidate.date)
    )
    .slice(0, limit)
    .map((item) => item.candidate);
}

export function formatBlogDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month, day));
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
