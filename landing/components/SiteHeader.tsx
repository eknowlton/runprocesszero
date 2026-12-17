import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { PidZeroMark } from "@/components/PidZeroMark";

export function SiteHeader({
  ctaHref = "/#contact",
  ctaLabel = "Book Init Checkup",
}: {
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <>
      <div className="border-b border-hair bg-paper print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 font-mono text-xs text-mute sm:px-6">
          <span>I-81 CORRIDOR · SYRACUSE — WATERTOWN — FORT DRUM</span>
          <span className="hidden items-center gap-2.5 sm:inline-flex">
            <PidZeroMark size="xs" />
            <span>· DIRECT ENGINEER: ETHAN KNOWLTON · NO CALL CENTERS</span>
          </span>
        </div>
      </div>

      <header className="sticky top-0 z-30 border-b border-hair bg-paper/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <LogoMark size={34} />
            <div className="leading-none">
              <span className="block font-mono text-lg font-semibold tracking-tight text-ink">
                proc<span className="text-accent">0</span>
              </span>
              <span className="block font-mono text-[10px] tracking-widest text-mute uppercase">
                Process Zero
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-secondary md:flex">
            <Link href="/tools" className="hover:text-accent-text transition-colors">
              Free Tools
            </Link>
            <Link href="/checkup" className="hover:text-accent-text transition-colors">
              Checkup
            </Link>
            <Link href="/blog" className="hover:text-accent-text transition-colors">
              Blog
            </Link>
            <Link href="/#pillars" className="hover:text-accent-text transition-colors">
              Pillars
            </Link>
            <Link href="/#pricing" className="hover:text-accent-text transition-colors">
              Pricing
            </Link>
            <Link href="/#contact" className="hover:text-accent-text transition-colors">
              Contact
            </Link>
          </nav>

          <Link
            href={ctaHref}
            className="inline-flex items-center justify-center bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-text shrink-0"
          >
            {ctaLabel}
          </Link>
        </div>
      </header>
    </>
  );
}
