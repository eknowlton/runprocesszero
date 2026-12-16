import type { ExecutiveSummaryReport } from "@/lib/security-tools";
import { CONTACT_EMAIL, SITE_DOMAIN, SITE_URL } from "@/lib/site-config";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildExecutiveEmailContent(
  report: ExecutiveSummaryReport,
  recipientName?: string
): { subject: string; text: string; html: string } {
  const greeting = recipientName?.trim()
    ? `Hi ${recipientName.trim()},`
    : "Hello,";

  const subject = `Process Zero Security Summary for ${report.domain} (${report.overallScore}/100 — ${report.verdictLabel})`;

  const textLines: string[] = [
    greeting,
    "",
    `Here is the Executive Security Summary for ${report.domain}, generated from Process Zero's free public checkup tools.`,
    "",
    `=== EXECUTIVE SUMMARY ===`,
    `Domain: ${report.domain}`,
    `Overall Score: ${report.overallScore} / 100 (${report.verdictLabel})`,
    `Checked: ${report.checkedAt.slice(0, 10)}`,
    "",
    report.narrative,
    "",
    "--- Area Breakdown ---",
    ...report.areas.map(
      (a) => `* ${a.label} [${a.status.toUpperCase()}]: ${a.headline} — ${a.plainNote}`
    ),
    "",
    "--- What to Fix First (In Simple Terms) ---",
    ...(report.priorities.length > 0
      ? report.priorities.map(
          (p, i) =>
            `${i + 1}. [${p.severity.toUpperCase()}] ${p.area} — ${p.title}\n   Why it matters: ${p.plainMeaning}\n   Next step: ${p.nextStep}`
        )
      : ["No urgent public issues or warnings were detected."]),
    ...(report.highlights.length > 0
      ? [
          "",
          "--- Already Working Well ---",
          ...report.highlights.map((h) => `* ${h}`),
        ]
      : []),
    "",
    "=== ABOUT PROCESS ZERO (proc0) ===",
    `Process Zero (${SITE_DOMAIN}) is a solo-operated Managed IT, cybersecurity readiness, and web operations partner serving small and mid-sized businesses (5-50 seats) along the I-81 corridor in Central & Northern New York (Syracuse, Oswego, Pulaski, Watertown, and Fort Drum).`,
    "",
    "We handle three core layers under one roof so small businesses don't get stuck between slow break-fix shops, 1-800 ticket queues, and vanished web freelancers:",
    "- proc0/sec: Email anti-spoofing (SPF/DKIM/DMARC), MFA, EDR/MDR, immutable backups & third-party compliance readiness",
    "- proc0/net: Office Wi-Fi, firewalls, workstations, printers & on-site hardware support",
    "- proc0/sys: Managed company websites, SSL, domain/DNS ownership cleanup & light automation",
    "",
    "Month-to-month terms, client-owned domains & accounts, starting at $95/user/month ($350/month minimum).",
    "",
    "=== CONTACT DETAILS ===",
    "Ethan Knowlton — Principal Engineer, Process Zero (proc0)",
    `Website: ${SITE_URL}`,
    `Free Tools: ${SITE_URL}/tools`,
    `Email: ${CONTACT_EMAIL}`,
    "Service Area: I-81 Corridor (Syracuse, Watertown, Fort Drum & North Country)",
    `Start with a 30-minute Init Checkup: ${SITE_URL}/#contact`,
  ];

  const prioritiesHtml =
    report.priorities.length > 0
      ? report.priorities
          .map(
            (p) => `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #1e293b;">
            <div style="font-size:12px;font-family:monospace;color:${
              p.severity === "urgent" ? "#fda4af" : "#fcd34d"
            };font-weight:bold;text-transform:uppercase;">
              ${escapeHtml(p.severity)} · ${escapeHtml(p.area)}
            </div>
            <div style="margin-top:4px;font-size:15px;font-weight:600;color:#f8fafc;">
              ${escapeHtml(p.title)}
            </div>
            <div style="margin-top:6px;font-size:13px;line-height:1.5;color:#cbd5e1;">
              <strong style="color:#f8fafc;">Why it matters:</strong> ${escapeHtml(p.plainMeaning)}
            </div>
            <div style="margin-top:6px;font-size:13px;line-height:1.5;color:#7df9ff;">
              <strong>Next step:</strong> ${escapeHtml(p.nextStep)}
            </div>
          </td>
        </tr>`
          )
          .join("")
      : `<tr><td style="padding:14px;color:#6ee7b7;font-size:14px;">No urgent public issues or warnings were detected.</td></tr>`;

  const areasHtml = report.areas
    .map(
      (a) => `
      <td style="width:33.3%;vertical-align:top;padding:12px;border:1px solid #1e293b;background:#0b0f17;">
        <div style="font-family:monospace;font-size:11px;color:#7df9ff;text-transform:uppercase;">
          ${escapeHtml(a.label)}
        </div>
        <div style="margin-top:6px;font-size:14px;font-weight:600;color:#f8fafc;">
          ${escapeHtml(a.headline)}
        </div>
        <div style="margin-top:6px;font-size:12px;line-height:1.45;color:#94a3b8;">
          ${escapeHtml(a.plainNote)}
        </div>
      </td>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#0b0f17;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table role="presentation" style="max-width:680px;width:100%;margin:0 auto;border-collapse:collapse;background:#111826;border:1px solid #1e293b;">
    <tr>
      <td style="padding:24px;border-bottom:1px solid #1e293b;">
        <div style="font-family:monospace;font-size:12px;color:#00e5ff;letter-spacing:0.08em;text-transform:uppercase;">
          Process Zero (proc0) // Executive Security Summary
        </div>
        <h1 style="margin:8px 0 4px;font-size:24px;line-height:1.2;color:#f8fafc;">
          ${escapeHtml(report.domain)} — ${report.overallScore}/100
        </h1>
        <div style="font-family:monospace;font-size:13px;color:#cbd5e1;">
          Status: <strong>${escapeHtml(report.verdictLabel)}</strong> · Checked ${escapeHtml(report.checkedAt.slice(0, 10))}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid #1e293b;">
        <p style="margin:0 0 12px;font-size:14px;color:#cbd5e1;">${escapeHtml(greeting)}</p>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#f8fafc;">
          ${escapeHtml(report.narrative)}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;border-bottom:1px solid #1e293b;">
        <table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px;">
          <tr>${areasHtml}</tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid #1e293b;">
        <div style="font-size:16px;font-weight:700;color:#f8fafc;margin-bottom:10px;">
          What to fix first (in simple terms)
        </div>
        <table role="presentation" style="width:100%;border-collapse:collapse;background:#0b0f17;border:1px solid #1e293b;">
          ${prioritiesHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;background:#0b0f17;">
        <div style="font-family:monospace;font-size:11px;color:#00e5ff;text-transform:uppercase;letter-spacing:0.08em;">
          About Process Zero (${escapeHtml(SITE_DOMAIN)})
        </div>
        <p style="margin:8px 0 12px;font-size:13px;line-height:1.55;color:#cbd5e1;">
          Process Zero (<strong>proc0</strong>) is a solo-operated Managed IT, cybersecurity readiness, and web operations partner serving 5–50 person businesses along the I-81 corridor (Syracuse, Oswego, Watertown, and Fort Drum). We manage email security, office networks, hardware, and company websites under one roof—month-to-month, with transparent pricing starting at $95/user/mo ($350/mo floor).
        </p>
        <div style="font-size:13px;line-height:1.6;color:#f8fafc;border-top:1px solid #1e293b;padding-top:12px;">
          <strong>Ethan Knowlton</strong> · Principal Engineer, Process Zero<br/>
          Web: <a href="${escapeHtml(SITE_URL)}" style="color:#7df9ff;">${escapeHtml(SITE_URL)}</a> ·
          Tools: <a href="${escapeHtml(SITE_URL)}/tools" style="color:#7df9ff;">${escapeHtml(SITE_DOMAIN)}/tools</a><br/>
          Email: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}" style="color:#7df9ff;">${escapeHtml(CONTACT_EMAIL)}</a> ·
          <a href="${escapeHtml(SITE_URL)}/#contact" style="color:#7df9ff;">Book a 30-Min Init Checkup</a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    text: textLines.join("\n"),
    html,
  };
}
