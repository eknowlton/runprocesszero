export type InlineNode =
  | { type: "text"; value: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "em"; children: InlineNode[] }
  | { type: "del"; children: InlineNode[] }
  | { type: "code"; value: string }
  | { type: "link"; href: string; children: InlineNode[] }
  | { type: "image"; src: string; alt: string };

export type CalloutKind = "note" | "tip" | "important" | "warning" | "caution";

export type ListItemNode = {
  children: InlineNode[];
  sublists?: BlockNode[];
};

export type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3 | 4; id: string; children: InlineNode[]; text: string }
  | { type: "paragraph"; children: InlineNode[] }
  | { type: "code"; language: string; code: string }
  | { type: "blockquote"; callout?: CalloutKind; blocks: BlockNode[] }
  | { type: "list"; ordered: boolean; items: ListItemNode[] }
  | { type: "table"; headers: InlineNode[][]; alignments: ("left" | "center" | "right")[]; rows: InlineNode[][][] }
  | { type: "hr" }
  | { type: "image"; src: string; alt: string; caption?: string };

export interface TocHeading {
  level: 2 | 3;
  id: string;
  text: string;
}

export interface ParsedMarkdown {
  blocks: BlockNode[];
  headings: TocHeading[];
}

export function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

export function isSafeImageSrc(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function slugifyHeading(text: string, usedIds: Map<string, number>): string {
  const base = text
    .toLowerCase()
    .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-") || "section";

  const count = usedIds.get(base) ?? 0;
  usedIds.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

export function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*\*|___|\*\*|__|\*|_|~~)/g, "")
    .trim();
}

export function parseInline(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  function pushText(text: string) {
    if (!text) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === "text") {
      prev.value += text;
    } else {
      nodes.push({ type: "text", value: text });
    }
  }

  while (i < input.length) {
    // Escaped character
    if (input[i] === "\\" && i + 1 < input.length) {
      pushText(input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code
    if (input[i] === "`") {
      const end = input.indexOf("`", i + 1);
      if (end !== -1) {
        nodes.push({ type: "code", value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Inline image ![alt](src)
    if (input[i] === "!" && input[i + 1] === "[") {
      const closeBracket = input.indexOf("]", i + 2);
      if (closeBracket !== -1 && input[closeBracket + 1] === "(") {
        const closeParen = input.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const alt = input.slice(i + 2, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          const src = rawUrl.split(/\s+/)[0] ?? "";
          if (isSafeImageSrc(src)) {
            nodes.push({ type: "image", src, alt });
          } else {
            pushText(alt);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Link [label](href)
    if (input[i] === "[") {
      const closeBracket = input.indexOf("]", i + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === "(") {
        const closeParen = input.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          const href = rawUrl.split(/\s+/)[0] ?? "";
          if (isSafeHref(href)) {
            nodes.push({
              type: "link",
              href,
              children: parseInline(label),
            });
          } else {
            pushText(label);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold + Italic ***...***
    if (input.startsWith("***", i)) {
      const end = input.indexOf("***", i + 3);
      if (end !== -1 && end > i + 3) {
        nodes.push({
          type: "strong",
          children: [{ type: "em", children: parseInline(input.slice(i + 3, end)) }],
        });
        i = end + 3;
        continue;
      }
    }

    // Bold **...** or __...__
    if (input.startsWith("**", i) || input.startsWith("__", i)) {
      const marker = input.slice(i, i + 2);
      const end = input.indexOf(marker, i + 2);
      if (end !== -1 && end > i + 2) {
        nodes.push({
          type: "strong",
          children: parseInline(input.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (input.startsWith("~~", i)) {
      const end = input.indexOf("~~", i + 2);
      if (end !== -1 && end > i + 2) {
        nodes.push({
          type: "del",
          children: parseInline(input.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Italic *...* or _..._ (avoid splitting snake_case)
    if (input[i] === "*" || input[i] === "_") {
      const marker = input[i];
      const prevChar = i > 0 ? input[i - 1] : " ";
      const nextChar = i + 1 < input.length ? input[i + 1] : " ";
      const canOpen =
        marker === "*" || (!/[a-zA-Z0-9]/.test(prevChar) && nextChar !== " ");

      if (canOpen) {
        let end = input.indexOf(marker, i + 1);
        while (end !== -1) {
          const after = end + 1 < input.length ? input[end + 1] : " ";
          const validClose =
            marker === "*" || !/[a-zA-Z0-9]/.test(after);
          if (validClose && end > i + 1) {
            break;
          }
          end = input.indexOf(marker, end + 1);
        }

        if (end !== -1 && end > i + 1) {
          nodes.push({
            type: "em",
            children: parseInline(input.slice(i + 1, end)),
          });
          i = end + 1;
          continue;
        }
      }
    }

    pushText(input[i]);
    i += 1;
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
      current += "|";
      i += 1;
    } else if (trimmed[i] === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += trimmed[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(
  separatorLine: string
): ("left" | "center" | "right")[] | null {
  if (!separatorLine.includes("|")) return null;
  const cells = splitTableRow(separatorLine);
  if (cells.length === 0) return null;
  const alignments: ("left" | "center" | "right")[] = [];
  for (const cell of cells) {
    if (!/^:?-{3,}:?$/.test(cell)) return null;
    if (cell.startsWith(":") && cell.endsWith(":")) {
      alignments.push("center");
    } else if (cell.endsWith(":")) {
      alignments.push("right");
    } else {
      alignments.push("left");
    }
  }
  return alignments;
}

function parseBlocks(
  lines: string[],
  usedIds: Map<string, number>,
  headings: TocHeading[],
  collectHeadings: boolean
): BlockNode[] {
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    // Blank line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ``` or ~~~
    const fenceMatch = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2].trim().split(/\s+/)[0] ?? "";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        if ((lines[i] ?? "").trim().startsWith(fence[0].repeat(fence.length))) {
          i += 1;
          break;
        }
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      blocks.push({
        type: "code",
        language: lang,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // Horizontal rule
    if (/^([-*_])(\s*\1){2,}$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Heading (# through ####)
    const headingMatch = /^(#{1,4})\s+(.+?)\s*#*$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const rawText = headingMatch[2];
      const plainText = stripInlineMarkdown(rawText);
      const id = slugifyHeading(plainText, usedIds);
      if (collectHeadings && (level === 2 || level === 3)) {
        headings.push({ level, id, text: plainText });
      }
      blocks.push({
        type: "heading",
        level,
        id,
        text: plainText,
        children: parseInline(rawText),
      });
      i += 1;
      continue;
    }

    // Standalone image ![alt](src "title")
    const imgMatch = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/.exec(trimmed);
    if (imgMatch && isSafeImageSrc(imgMatch[2])) {
      blocks.push({
        type: "image",
        alt: imgMatch[1],
        src: imgMatch[2],
        caption: imgMatch[3] || undefined,
      });
      i += 1;
      continue;
    }

    // Blockquote / GitHub Callout
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      let callout: CalloutKind | undefined;
      if (quoteLines.length > 0) {
        const alertMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i.exec(
          quoteLines[0] ?? ""
        );
        if (alertMatch) {
          callout = alertMatch[1].toLowerCase() as CalloutKind;
          if (alertMatch[2]) {
            quoteLines[0] = alertMatch[2];
          } else {
            quoteLines.shift();
          }
        }
      }
      const innerBlocks = parseBlocks(quoteLines, usedIds, headings, false);
      blocks.push({ type: "blockquote", callout, blocks: innerBlocks });
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      parseTableAlignments((lines[i + 1] ?? "").trim())
    ) {
      const alignments = parseTableAlignments((lines[i + 1] ?? "").trim())!;
      const headerCells = splitTableRow(line);
      i += 2;
      const rows: InlineNode[][][] = [];
      while (i < lines.length) {
        const rowLine = lines[i] ?? "";
        if (!rowLine.trim() || !rowLine.includes("|")) break;
        const cells = splitTableRow(rowLine);
        rows.push(
          alignments.map((_, colIdx) => parseInline(cells[colIdx] ?? ""))
        );
        i += 1;
      }
      blocks.push({
        type: "table",
        headers: alignments.map((_, colIdx) => parseInline(headerCells[colIdx] ?? "")),
        alignments,
        rows,
      });
      continue;
    }

    // List (ordered or unordered)
    const ulMatch = /^(\s*)[-*+]\s+(.*)$/.exec(line);
    const olMatch = /^(\s*)\d+[.)]\s+(.*)$/.exec(line);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const baseIndent = (ulMatch ?? olMatch)![1].length;
      const items: ListItemNode[] = [];

      while (i < lines.length) {
        const curr = lines[i] ?? "";
        const currTrimmed = curr.trim();
        if (!currTrimmed) {
          // Stop list on blank line unless next line is a continued indented item
          const next = lines[i + 1] ?? "";
          const nextItemMatch = ordered
            ? /^(\s*)\d+[.)]\s+/.exec(next)
            : /^(\s*)[-*+]\s+/.exec(next);
          if (nextItemMatch && nextItemMatch[1].length >= baseIndent) {
            i += 1;
            continue;
          }
          break;
        }

        const itemMatch = ordered
          ? /^(\s*)\d+[.)]\s+(.*)$/.exec(curr)
          : /^(\s*)[-*+]\s+(.*)$/.exec(curr);

        if (itemMatch && itemMatch[1].length === baseIndent) {
          const itemLines = [itemMatch[2]];
          const nestedLines: string[] = [];
          i += 1;

          while (i < lines.length) {
            const sub = lines[i] ?? "";
            const subTrimmed = sub.trim();
            if (!subTrimmed) break;
            const subListMatch = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/.exec(sub);
            if (subListMatch) {
              if (subListMatch[1].length > baseIndent) {
                nestedLines.push(sub.slice(Math.min(sub.length, baseIndent + 2)));
                i += 1;
                continue;
              }
              break;
            }
            if (/^\s{2,}/.test(sub)) {
              itemLines.push(subTrimmed);
              i += 1;
              continue;
            }
            break;
          }

          items.push({
            children: parseInline(itemLines.join(" ")),
            sublists:
              nestedLines.length > 0
                ? parseBlocks(nestedLines, usedIds, headings, false)
                : undefined,
          });
          continue;
        }

        break;
      }

      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // Paragraph (collect contiguous lines until blank or another block start)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curr = lines[i] ?? "";
      const currTrimmed = curr.trim();
      if (
        !currTrimmed ||
        /^(#{1,4})\s+/.test(currTrimmed) ||
        /^(`{3,}|~{3,})/.test(currTrimmed) ||
        /^([-*_])(\s*\1){2,}$/.test(currTrimmed) ||
        currTrimmed.startsWith(">") ||
        /^(\s*)[-*+]\s+/.test(curr) ||
        /^(\s*)\d+[.)]\s+/.test(curr) ||
        /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/.test(currTrimmed) ||
        (curr.includes("|") &&
          i + 1 < lines.length &&
          parseTableAlignments((lines[i + 1] ?? "").trim()))
      ) {
        break;
      }
      paraLines.push(currTrimmed);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        children: parseInline(paraLines.join(" ")),
      });
    } else {
      i += 1;
    }
  }

  return blocks;
}

export function parseMarkdown(source: string): ParsedMarkdown {
  const normalized = source.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const usedIds = new Map<string, number>();
  const headings: TocHeading[] = [];
  const blocks = parseBlocks(lines, usedIds, headings, true);
  return { blocks, headings };
}
