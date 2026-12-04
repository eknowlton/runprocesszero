import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/checkup";
import { sendViaResend } from "@/lib/mailer";
import { buildExecutiveEmailContent } from "@/lib/report-email";
import { runExecutiveSummary } from "@/lib/security-tools";
import { CONTACT_EMAIL, NOREPLY_FROM_EMAIL } from "@/lib/site-config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface EmailReportBody {
  domain?: unknown;
  toEmail?: unknown;
  recipientName?: unknown;
  website_url?: unknown;
}

function cleanStr(val: unknown, max: number): string {
  return typeof val === "string" ? val.trim().slice(0, max) : "";
}

export async function POST(request: NextRequest) {
  let raw: EmailReportBody;
  try {
    raw = (await request.json()) as EmailReportBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  // Honeypot guard
  if (cleanStr(raw.website_url, 120)) {
    return NextResponse.json({ ok: true, delivered: true, mode: "delivered" });
  }

  const domain = normalizeDomain(cleanStr(raw.domain, 253));
  const toEmail = cleanStr(raw.toEmail, 160);
  const recipientName = cleanStr(raw.recipientName, 120);

  if (!domain) {
    return NextResponse.json(
      { error: "Missing or invalid business domain." },
      { status: 400 }
    );
  }

  if (!EMAIL_RE.test(toEmail)) {
    return NextResponse.json(
      { error: "Please enter a valid recipient email address." },
      { status: 400 }
    );
  }

  let report;
  try {
    report = await runExecutiveSummary(domain);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not generate executive summary for that domain.",
      },
      { status: 400 }
    );
  }

  const emailContent = buildExecutiveEmailContent(report, recipientName);
  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || NOREPLY_FROM_EMAIL;
  const replyTo =
    process.env.CONTACT_REPLY_TO ||
    process.env.CONTACT_TO_EMAIL ||
    CONTACT_EMAIL;

  if (!resendApiKey) {
    return NextResponse.json(
      {
        ok: false,
        delivered: false,
        mode: "prepared",
        subject: emailContent.subject,
        text: emailContent.text,
        deliveryError: "Automated email sending is not configured on this environment yet.",
      },
      { status: 503 }
    );
  }

  const result = await sendViaResend({
    apiKey: resendApiKey,
    from: fromEmail,
    to: [toEmail],
    replyTo,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        delivered: false,
        mode: "prepared",
        subject: emailContent.subject,
        text: emailContent.text,
        deliveryError: result.error || "Email delivery failed.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    delivered: true,
    mode: "delivered",
    toEmail,
  });
}
