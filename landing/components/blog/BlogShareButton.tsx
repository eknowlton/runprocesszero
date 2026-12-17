"use client";

import { useState } from "react";
import { trackEvent } from "@/lib/analytics";

export function BlogShareButton({
  url,
  slug,
}: {
  url: string;
  slug: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      trackEvent("blog_share", { method: "copy_link", slug });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="border border-hair bg-paper px-3 py-1.5 font-mono text-xs text-accent-text transition-colors hover:border-accent cursor-pointer"
    >
      {copied ? "Link Copied ✓" : "Copy Article Link"}
    </button>
  );
}
