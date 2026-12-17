import Link from "next/link";
import { PidZeroMark } from "@/components/PidZeroMark";
import { SITE_DOMAIN } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="border-t border-hair bg-paper print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-mono font-semibold text-ink">
              proc<span className="text-accent">0</span>
            </span>
            <PidZeroMark size="xs" framed />
            <span className="font-mono text-xs text-mute">
              Process Zero · Ethan Knowlton · {SITE_DOMAIN}
            </span>
            <Link
              href="/tools"
              className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
            >
              Free Security Tools
            </Link>
            <Link
              href="/checkup"
              className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
            >
              Full Checkup
            </Link>
            <Link
              href="/blog"
              className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
            >
              Blog
            </Link>
            <a
              href="/blog/rss.xml"
              className="font-mono text-xs text-mute underline decoration-hair underline-offset-4 hover:text-accent-text hover:decoration-accent"
            >
              RSS
            </a>
          </div>
          <p className="font-mono text-xs text-mute">
            Month-to-month · Client-owned domains &amp; accounts · I-81 Corridor, NY
          </p>
        </div>
        <p className="font-mono text-xs leading-relaxed text-mute">
          Built by{" "}
          <a
            href="https://01a.in"
            className="text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
          >
            Ethan Knowlton
          </a>{" "}
          — software developer exploring cybersecurity, hacking simulations, and
          dev tools. Jump into{" "}
          <a
            href="https://netgrid.01a.in/"
            className="text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
          >
            netgrid.01a.in
          </a>{" "}
          or{" "}
          <a
            href="https://dv.01a.in/"
            className="text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
          >
            dv.01a.in
          </a>
          , or poke around the{" "}
          <a
            href="https://01a.in"
            className="text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
          >
            live shell
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
