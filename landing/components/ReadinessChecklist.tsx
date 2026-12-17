"use client";

import { useState } from "react";
import { useCheckupContext } from "@/components/CheckupContext";
import { trackEvent } from "@/lib/analytics";

interface ChecklistItem {
  id: string;
  pillar: "proc0/sec" | "proc0/net" | "proc0/sys";
  title: string;
  detail: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "mfa",
    pillar: "proc0/sec",
    title: "MFA on every email account",
    detail: "Required on all Microsoft 365 / Google Workspace users—not just admins.",
  },
  {
    id: "email-auth",
    pillar: "proc0/sec",
    title: "SPF, DKIM & DMARC configured",
    detail: "Prevents scammers from spoofing your domain on fake invoices.",
  },
  {
    id: "offboarding",
    pillar: "proc0/sec",
    title: "Former staff removed everywhere",
    detail: "Old logins stripped from email, shared drives, VPN, and banking/payroll.",
  },
  {
    id: "edr",
    pillar: "proc0/sec",
    title: "Managed EDR/MDR on every workstation",
    detail: "Active threat monitoring on all desktops and laptops—beyond basic Defender.",
  },
  {
    id: "backups",
    pillar: "proc0/sec",
    title: "Immutable cloud backups + tested restore",
    detail: "Automated M365/Google backups and an off-site copy tested for real recovery.",
  },
  {
    id: "patching",
    pillar: "proc0/net",
    title: "Weekly verified OS & app patching",
    detail: "Windows, browsers, PDF tools, and line-of-business apps stay current.",
  },
  {
    id: "wifi",
    pillar: "proc0/net",
    title: "Business firewall & segmented Wi-Fi",
    detail: "Staff workstations isolated from guest Wi-Fi, phones, and IoT devices.",
  },
  {
    id: "rack-docs",
    pillar: "proc0/net",
    title: "Switches, printers & ISP handoff labeled",
    detail: "No mystery cables or undocumented vendor boxes in the closet.",
  },
  {
    id: "registrar",
    pillar: "proc0/sys",
    title: "Your business owns its domain & DNS",
    detail: "Registrar login is in your company's name—not trapped under a vanished freelancer.",
  },
  {
    id: "website-ssl",
    pillar: "proc0/sys",
    title: "Valid SSL, uptime alerts & site backups",
    detail: "Company website updates run smoothly with daily rollback protection.",
  },
];

type ItemState = "unreviewed" | "solid" | "gap";

export function ReadinessChecklist() {
  const [states, setStates] = useState<Record<string, ItemState>>({});
  const checkupCtx = useCheckupContext();

  function setItemState(id: string, next: ItemState) {
    setStates((prev) => ({
      ...prev,
      [id]: prev[id] === next ? "unreviewed" : next,
    }));
  }

  const solidCount = CHECKLIST_ITEMS.filter((i) => states[i.id] === "solid").length;
  const gapItems = CHECKLIST_ITEMS.filter((i) => states[i.id] === "gap");
  const unreviewedCount = CHECKLIST_ITEMS.length - solidCount - gapItems.length;

  function handleAttach() {
    if (!checkupCtx) return;
    const lines = [
      `10-Point Init Checkup Self-Review (${solidCount}/10 verified, ${gapItems.length} flagged, ${unreviewedCount} unchecked):`,
      ...gapItems.map((i) => `- [NEEDS REVIEW] (${i.pillar}) ${i.title}`),
    ];
    if (gapItems.length === 0) {
      lines.push("- Looking for an independent baseline review across all 10 controls.");
    }
    trackEvent("attach_diagnostics", {
      source: "readiness_checklist",
      solid_count: solidCount,
      gap_count: gapItems.length,
    });
    checkupCtx.attachChecklistGaps(lines.join("\n"));
  }

  return (
    <div className="mt-10 border border-hair bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-hair pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
            Transparent Scope // What We Actually Inspect
          </p>
          <h3 className="mt-1 font-display text-xl font-bold text-ink">
            The 10-Point Init Checkup Scorecard
          </h3>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="border border-success/40 bg-success/10 px-2.5 py-1 text-success-text">
            {solidCount} SOLID
          </span>
          <span className="border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-amber-300">
            {gapItems.length} FLAGGED
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {CHECKLIST_ITEMS.map((item, idx) => {
          const current = states[item.id] ?? "unreviewed";
          return (
            <div
              key={item.id}
              className={`border p-4 transition-colors ${
                current === "solid"
                  ? "border-success/50 bg-paper"
                  : current === "gap"
                    ? "border-amber-400/50 bg-paper"
                    : "border-hair bg-paper"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] text-accent-text">
                    {String(idx + 1).padStart(2, "0")} · {item.pillar}
                  </span>
                  <p className="mt-0.5 text-sm font-semibold text-ink">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {item.detail}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setItemState(item.id, "solid")}
                  className={`border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                    current === "solid"
                      ? "border-success bg-success/20 text-success-text font-semibold"
                      : "border-hair bg-surface text-mute hover:border-mute"
                  }`}
                >
                  Verified
                </button>
                <button
                  type="button"
                  onClick={() => setItemState(item.id, "gap")}
                  className={`border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                    current === "gap"
                      ? "border-amber-400 bg-amber-400/20 text-amber-300 font-semibold"
                      : "border-hair bg-surface text-mute hover:border-mute"
                  }`}
                >
                  Not Sure / Needs Fix
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-hair pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-secondary">
          Mark what you aren&apos;t sure about—you keep the exact checklist either way, with zero obligation.
        </p>
        {checkupCtx && (
          <button
            type="button"
            onClick={handleAttach}
            className="inline-flex items-center justify-center bg-accent px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-accent-text cursor-pointer shrink-0"
          >
            Attach Checklist to Init Checkup →
          </button>
        )}
      </div>
    </div>
  );
}
