import Link from "next/link";
import { SITE_DOMAIN } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="border-t border-hair bg-paper print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-mono font-semibold text-ink">
            proc<span className="text-accent">0</span>
          </span>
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
            href="/brokers"
            className="font-mono text-xs text-accent-text underline decoration-hair underline-offset-4 hover:decoration-accent"
          >
            Insurance Broker Readiness
          </Link>
        </div>
        <p className="font-mono text-xs text-mute">
          Month-to-month · Client-owned domains &amp; accounts · I-81 Corridor, NY
        </p>
      </div>
    </footer>
  );
}
