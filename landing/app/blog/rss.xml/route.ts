import { getAllPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site-config";

export const dynamic = "force-static";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822Date(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return new Date().toUTCString();
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
  );
  return d.toUTCString();
}

export async function GET() {
  const posts = getAllPosts();
  const lastBuildDate =
    posts.length > 0 ? toRfc822Date(posts[0].date) : new Date().toUTCString();

  const itemsXml = posts
    .map((post) => {
      const link = `${SITE_URL}/blog/${post.slug}`;
      const categories = [post.pillar, ...post.tags]
        .map((cat) => `<category>${escapeXml(cat)}</category>`)
        .join("");

      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${toRfc822Date(post.date)}</pubDate>`,
        `      <description>${escapeXml(post.description)}</description>`,
        `      ${categories}`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Process Zero (proc0) — Field Notes &amp; Guides</title>
    <link>${escapeXml(`${SITE_URL}/blog`)}</link>
    <description>Plain-English guides on small-business IT, cybersecurity, email authentication, office networking, and websites along the I-81 corridor.</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${SITE_URL}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(rssXml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
