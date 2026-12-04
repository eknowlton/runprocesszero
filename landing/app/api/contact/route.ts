import { NextRequest, NextResponse } from "next/server";
import { NOREPLY_FROM_EMAIL, SITE_DOMAIN } from "@/lib/site-config";

interface ContactPayload {
  name?: unknown;
  company?: unknown;
  email?: unknown;
  phone?: unknown;
  area?: unknown;
  seats?: unknown;
  topic?: unknown;
  notes?: unknown;
  attachedDiagnostics?: unknown;
  website_url?: unknown; // Honeypot field
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let raw: ContactPayload;
  try {
    raw = (await request.json()) as ContactPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  // Silently accept honeypot triggers without forwarding.
  if (cleanText(raw.website_url, 120)) {
    return NextResponse.json({
      ok: true,
      delivered: true,
      mode: "accepted",
    });
  }

  const name = cleanText(raw.name, 120);
  const company = cleanText(raw.company, 160);
  const email = cleanText(raw.email, 160);
  const phone = cleanText(raw.phone, 40);
  const area = cleanText(raw.area, 80) || "Not specified";
  const seats = cleanText(raw.seats, 40) || "Not specified";
  const topic = cleanText(raw.topic, 120) || "Init Checkup";
  const notes = cleanText(raw.notes, 3000);
  const attachedDiagnostics = cleanText(raw.attachedDiagnostics, 4000);

  if (!name || !company || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please provide your name, business name, and a valid work email." },
      { status: 400 }
    );
  }

  const summaryLines = [
    `Name: ${name}`,
    `Company: ${company}`,
    `Email: ${email}`,
    ...(phone ? [`Phone: ${phone}`] : []),
    `Location: ${area}`,
    `Team Size: ${seats}`,
    `Focus: ${topic}`,
    "",
    "Notes:",
    notes || "(None provided)",
    ...(attachedDiagnostics ? ["", "Attached Pre-Checkup Diagnostics:", attachedDiagnostics] : []),
  ];
  const plainBody = summaryLines.join("\n");

  const resendApiKey = process.env.RESEND_API_KEY;
  const webhookUrl = process.env.CONTACT_WEBHOOK_URL;
  const toEmail = process.env.CONTACT_TO_EMAIL || "eknowlton@gmail.com";
  const fromEmail = process.env.CONTACT_FROM_EMAIL || NOREPLY_FROM_EMAIL;

  let delivered = false;
  const errors: string[] = [];
  const deliveryErrors: string[] = [];

  if (resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email,
          subject: `[proc0] ${company} (${seats}) — ${topic}`,
          text: plainBody,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        delivered = true;
      } else {
        const error = `Resend HTTP ${res.status}`;
        errors.push(error);
        deliveryErrors.push(error);
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Resend request failed");
      deliveryErrors.push("Resend request failed; check Worker logs.");
    }
  }

  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: SITE_DOMAIN,
          receivedAt: new Date().toISOString(),
          name,
          company,
          email,
          phone,
          area,
          seats,
          topic,
          notes,
          attachedDiagnostics,
          text: `[proc0 Init Checkup] ${company} — ${name} (${email})\n${plainBody}`,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        delivered = true;
      } else {
        const error = `Webhook HTTP ${res.status}`;
        errors.push(error);
        deliveryErrors.push(error);
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Webhook request failed");
      deliveryErrors.push("Webhook request failed; check Worker logs.");
    }
  }

  if (errors.length > 0 && !delivered) {
    console.error("[proc0/contact] delivery failed:", errors.join("; "));
  }

  const deliveryError = delivered
    ? undefined
    : deliveryErrors.length > 0
      ? deliveryErrors.join("; ")
      : "No email delivery provider is configured.";
  const status = delivered ? 200 : errors.length > 0 ? 502 : 503;

  return NextResponse.json(
    {
      ok: delivered,
      requestValid: true,
      delivered,
      mode: delivered ? "delivered" : "prepared",
      ...(deliveryError ? { deliveryError } : {}),
    },
    { status }
  );
}
