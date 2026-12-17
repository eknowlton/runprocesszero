import Link from "next/link";
import type { ReactNode } from "react";
import { CopyTextButton } from "@/components/tools/ToolUiPrimitives";
import type {
  BlockNode,
  CalloutKind,
  InlineNode,
  ListItemNode,
} from "@/lib/markdown";

const CALLOUT_STYLES: Record<
  CalloutKind,
  { label: string; container: string; title: string }
> = {
  note: {
    label: "NOTE",
    container: "border-accent/50 bg-accent/5",
    title: "text-accent-text",
  },
  tip: {
    label: "TIP",
    container: "border-success/50 bg-success/5",
    title: "text-success-text",
  },
  important: {
    label: "IMPORTANT",
    container: "border-accent bg-surface",
    title: "text-accent-text",
  },
  warning: {
    label: "WARNING",
    container: "border-amber-400/50 bg-amber-400/5",
    title: "text-amber-300",
  },
  caution: {
    label: "CAUTION",
    container: "border-rose-400/50 bg-rose-400/5",
    title: "text-rose-300",
  },
};

function renderInline(nodes: InlineNode[], keyPrefix = "in"): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case "text":
        return <span key={key}>{node.value}</span>;
      case "strong":
        return (
          <strong key={key} className="font-semibold text-ink">
            {renderInline(node.children, key)}
          </strong>
        );
      case "em":
        return (
          <em key={key} className="italic text-ink-secondary">
            {renderInline(node.children, key)}
          </em>
        );
      case "del":
        return (
          <del key={key} className="text-mute line-through">
            {renderInline(node.children, key)}
          </del>
        );
      case "code":
        return (
          <code
            key={key}
            className="border border-hair bg-surface px-1.5 py-0.5 font-mono text-[0.875em] text-accent-text"
          >
            {node.value}
          </code>
        );
      case "image":
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={key}
            src={node.src}
            alt={node.alt}
            loading="lazy"
            className="inline-block max-w-full border border-hair"
          />
        );
      case "link": {
        const isInternal =
          node.href.startsWith("/") || node.href.startsWith("#");
        const className =
          "text-accent-text underline decoration-hair underline-offset-4 transition-colors hover:decoration-accent";
        if (isInternal) {
          return (
            <Link key={key} href={node.href} className={className}>
              {renderInline(node.children, key)}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
          >
            {renderInline(node.children, key)}
          </a>
        );
      }
    }
  });
}

function renderListItems(
  items: ListItemNode[],
  ordered: boolean,
  keyPrefix: string
): ReactNode {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag
      className={`space-y-2.5 pl-6 text-base leading-relaxed text-ink-secondary ${
        ordered ? "list-decimal" : "list-disc marker:text-accent-text"
      }`}
    >
      {items.map((item, idx) => {
        const itemKey = `${keyPrefix}-li-${idx}`;
        return (
          <li key={itemKey} className="pl-1">
            <div>{renderInline(item.children, itemKey)}</div>
            {item.sublists && item.sublists.length > 0 && (
              <div className="mt-2">{renderBlocks(item.sublists, itemKey)}</div>
            )}
          </li>
        );
      })}
    </Tag>
  );
}

function renderBlocks(blocks: BlockNode[], keyPrefix = "blk"): ReactNode[] {
  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (block.type) {
      case "heading": {
        if (block.level === 1) {
          return (
            <h1
              key={key}
              id={block.id}
              className="scroll-mt-24 pt-4 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {renderInline(block.children, key)}
            </h1>
          );
        }
        if (block.level === 2) {
          return (
            <h2
              key={key}
              id={block.id}
              className="group scroll-mt-24 border-t border-hair pt-8 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl"
            >
              <a
                href={`#${block.id}`}
                className="inline-flex items-baseline gap-2 hover:text-accent-text transition-colors"
              >
                <span>{renderInline(block.children, key)}</span>
                <span
                  aria-hidden="true"
                  className="font-mono text-xs text-mute opacity-0 transition-opacity group-hover:opacity-100"
                >
                  #
                </span>
              </a>
            </h2>
          );
        }
        if (block.level === 3) {
          return (
            <h3
              key={key}
              id={block.id}
              className="group scroll-mt-24 pt-4 font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
            >
              <a
                href={`#${block.id}`}
                className="inline-flex items-baseline gap-2 hover:text-accent-text transition-colors"
              >
                <span>{renderInline(block.children, key)}</span>
                <span
                  aria-hidden="true"
                  className="font-mono text-xs text-mute opacity-0 transition-opacity group-hover:opacity-100"
                >
                  #
                </span>
              </a>
            </h3>
          );
        }
        return (
          <h4
            key={key}
            id={block.id}
            className="scroll-mt-24 pt-2 font-mono text-sm font-semibold uppercase tracking-wider text-accent-text"
          >
            {renderInline(block.children, key)}
          </h4>
        );
      }

      case "paragraph":
        return (
          <p
            key={key}
            className="text-base leading-[1.7] text-ink-secondary"
          >
            {renderInline(block.children, key)}
          </p>
        );

      case "code":
        return (
          <div key={key} className="border border-hair bg-paper">
            <div className="flex items-center justify-between border-b border-hair bg-surface px-4 py-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
                {block.language || "text"}
              </span>
              <CopyTextButton text={block.code} label="Copy" />
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink sm:text-sm">
              <code>{block.code}</code>
            </pre>
          </div>
        );

      case "blockquote": {
        if (block.callout) {
          const style = CALLOUT_STYLES[block.callout];
          return (
            <aside
              key={key}
              className={`border-l-4 border border-hair p-5 space-y-2 ${style.container}`}
            >
              <p
                className={`font-mono text-xs font-semibold uppercase tracking-wider ${style.title}`}
              >
                [{style.label}]
              </p>
              <div className="space-y-3">
                {renderBlocks(block.blocks, key)}
              </div>
            </aside>
          );
        }
        return (
          <blockquote
            key={key}
            className="border-l-2 border-accent bg-surface/60 px-5 py-4 space-y-2 text-ink-secondary"
          >
            {renderBlocks(block.blocks, key)}
          </blockquote>
        );
      }

      case "list":
        return (
          <div key={key}>
            {renderListItems(block.items, block.ordered, key)}
          </div>
        );

      case "table":
        return (
          <div
            key={key}
            className="overflow-x-auto border border-hair bg-surface"
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-hair bg-paper font-mono text-xs uppercase tracking-wider text-accent-text">
                <tr>
                  {block.headers.map((header, colIdx) => (
                    <th
                      key={`${key}-th-${colIdx}`}
                      className={`px-4 py-3 font-semibold ${
                        block.alignments[colIdx] === "center"
                          ? "text-center"
                          : block.alignments[colIdx] === "right"
                            ? "text-right"
                            : "text-left"
                      }`}
                    >
                      {renderInline(header, `${key}-th-${colIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-hair text-ink-secondary">
                {block.rows.map((row, rowIdx) => (
                  <tr
                    key={`${key}-tr-${rowIdx}`}
                    className="hover:bg-paper/40 transition-colors"
                  >
                    {row.map((cell, colIdx) => (
                      <td
                        key={`${key}-td-${rowIdx}-${colIdx}`}
                        className={`px-4 py-3 align-top ${
                          block.alignments[colIdx] === "center"
                            ? "text-center"
                            : block.alignments[colIdx] === "right"
                              ? "text-right"
                              : "text-left"
                        }`}
                      >
                        {renderInline(
                          cell,
                          `${key}-td-${rowIdx}-${colIdx}`
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case "hr":
        return <hr key={key} className="my-4 border-hair" />;

      case "image":
        return (
          <figure key={key} className="border border-hair bg-surface p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={block.src}
              alt={block.alt}
              loading="lazy"
              className="w-full h-auto border border-hair"
            />
            {(block.caption || block.alt) && (
              <figcaption className="mt-2 font-mono text-xs text-mute">
                {block.caption || block.alt}
              </figcaption>
            )}
          </figure>
        );
    }
  });
}

export function MarkdownContent({ blocks }: { blocks: BlockNode[] }) {
  return <div className="space-y-5">{renderBlocks(blocks)}</div>;
}
