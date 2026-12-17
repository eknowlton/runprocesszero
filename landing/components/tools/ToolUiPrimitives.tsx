"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import type { CheckStatus } from "@/lib/checkup";
import type { ToolFinding } from "@/lib/security-tools";

export function ToolkitSectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="max-w-3xl">
      <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
        {eyebrow}
      </p>
      <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        {children}
      </p>
    </div>
  );
}

export const TOOL_STATUS_STYLES: Record<
  CheckStatus,
  { tag: string; className: string }
> = {
  pass: {
    tag: "[PASS]",
    className: "border-success/40 bg-success/10 text-success-text",
  },
  warn: {
    tag: "[WARN]",
    className: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  },
  fail: {
    tag: "[FAIL]",
    className: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  },
  info: {
    tag: "[INFO]",
    className: "border-accent/40 bg-accent/10 text-accent-text",
  },
};

export function StatusBadge({ status }: { status: CheckStatus }) {
  const style = TOOL_STATUS_STYLES[status];
  return (
    <span
      className={`border px-2 py-0.5 font-mono text-[11px] font-semibold ${style.className}`}
    >
      {style.tag}
    </span>
  );
}

export function FindingList({ findings }: { findings: ToolFinding[] }) {
  return (
    <div className="divide-y divide-hair border border-hair bg-surface">
      {findings.map((item) => (
        <div key={item.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={item.status} />
            <h4 className="font-display text-base font-semibold text-ink">
              {item.label}
            </h4>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {item.summary}
          </p>
          {item.recommendation && (
            <p className="mt-2 text-sm text-ink">
              <span className="font-mono text-xs text-accent-text mr-1.5">
                FIX →
              </span>
              {item.recommendation}
            </p>
          )}
          {item.detail && (
            <pre className="mt-3 overflow-x-auto border border-hair bg-paper px-3 py-2 font-mono text-xs text-mute">
              {item.detail}
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}

export function CopyTextButton({
  text,
  label = "Copy",
  onCopy,
}: {
  text: string;
  label?: string;
  onCopy?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="border border-hair bg-paper px-3 py-1.5 font-mono text-xs text-accent-text transition-colors hover:border-accent cursor-pointer shrink-0"
    >
      {copied ? "Copied ✓" : label}
    </button>
  );
}
