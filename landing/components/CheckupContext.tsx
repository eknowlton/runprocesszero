"use client";

import { createContext, useContext, useState } from "react";
import type { DomainTrustReport } from "@/lib/domain-check";

export type InquiryTopic =
  | "Init Checkup (IT + Security + Web)"
  | "Cyber Insurance Readiness (proc0/sec)"
  | "Office Network & Hardware (proc0/net)"
  | "Website Care or Build (proc0/sys)"
  | "Insurance Broker Partnership";

interface CheckupContextValue {
  domainSummary: string;
  checklistSummary: string;
  preferredTopic: InquiryTopic | null;
  attachDomainReport: (report: DomainTrustReport) => void;
  attachChecklistGaps: (summary: string) => void;
  setPreferredTopic: (topic: InquiryTopic | null) => void;
  clearAttachments: () => void;
}

const CheckupContext = createContext<CheckupContextValue | null>(null);

export function CheckupProvider({ children }: { children: React.ReactNode }) {
  const [domainSummary, setDomainSummary] = useState("");
  const [checklistSummary, setChecklistSummary] = useState("");
  const [preferredTopic, setPreferredTopic] = useState<InquiryTopic | null>(null);

  function scrollToContact() {
    const el = document.getElementById("contact");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function attachDomainReport(report: DomainTrustReport) {
    const lines = [
      `Domain Check (${report.domain}) — Score: ${report.score}/100 (${report.readinessLabel})`,
      ...report.checks.map(
        (c) => `- [${c.status.toUpperCase()}] ${c.label}: ${c.headline}`
      ),
    ];
    setDomainSummary(lines.join("\n"));

    const hasSecGap = report.checks.some(
      (c) => c.pillar === "proc0/sec" && (c.status === "fail" || c.status === "warn")
    );
    setPreferredTopic(
      hasSecGap
        ? "Cyber Insurance Readiness (proc0/sec)"
        : "Init Checkup (IT + Security + Web)"
    );
    scrollToContact();
  }

  function attachChecklistGaps(summary: string) {
    setChecklistSummary(summary);
    setPreferredTopic("Init Checkup (IT + Security + Web)");
    scrollToContact();
  }

  function clearAttachments() {
    setDomainSummary("");
    setChecklistSummary("");
  }

  return (
    <CheckupContext.Provider
      value={{
        domainSummary,
        checklistSummary,
        preferredTopic,
        attachDomainReport,
        attachChecklistGaps,
        setPreferredTopic,
        clearAttachments,
      }}
    >
      {children}
    </CheckupContext.Provider>
  );
}

export function useCheckupContext() {
  return useContext(CheckupContext);
}
