"use client";

import { useState } from "react";
import {
  useCheckupContext,
  type InquiryTopic,
} from "@/components/CheckupContext";
import { trackEvent } from "@/lib/analytics";

const TOPICS: InquiryTopic[] = [
  "Init Checkup (IT + Security + Web)",
  "Third-Party Compliance Readiness (proc0/sec)",
  "Office Network & Hardware (proc0/net)",
  "Website Care or Build (proc0/sys)",
];

export function ContactForm({
  defaultTopic = "Init Checkup (IT + Security + Web)",
}: {
  defaultTopic?: InquiryTopic;
}) {
  const checkupCtx = useCheckupContext();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("Syracuse Metro");
  const [seats, setSeats] = useState("5–15 seats");
  const [selectedTopic, setSelectedTopic] = useState<InquiryTopic>(defaultTopic);
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    delivered: boolean;
    deliveryError?: string;
    plainSummary: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeTopic = checkupCtx?.preferredTopic ?? selectedTopic;
  const attachedDiagnostics = [
    checkupCtx?.domainSummary,
    checkupCtx?.checklistSummary,
  ]
    .filter(Boolean)
    .join("\n\n");

  function buildPlainSummary() {
    return [
      `Name: ${name}`,
      `Company: ${company}`,
      `Email: ${email}`,
      ...(phone ? [`Phone: ${phone}`] : []),
      `Area: ${area}`,
      `Team Size: ${seats}`,
      `Focus: ${activeTopic}`,
      "",
      "Notes:",
      notes || "(None provided)",
      ...(attachedDiagnostics
        ? ["", "Attached Diagnostics:", attachedDiagnostics]
        : []),
    ].join("\n");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const summary = buildPlainSummary();
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          company,
          email,
          phone,
          area,
          seats,
          topic: activeTopic,
          notes,
          attachedDiagnostics,
          website_url: honeypot,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        requestValid?: boolean;
        delivered?: boolean;
        deliveryError?: string;
        error?: string;
      };
      if (!data.requestValid) {
        trackEvent("contact_form_error", { reason: "validation_or_server" });
        setError(data.error || "Unable to prepare your request. Please email eknowlton@gmail.com directly.");
        return;
      }
      trackEvent("generate_lead", {
        topic: activeTopic,
        area,
        seats,
        delivery_status: data.delivered ? "delivered" : "fallback",
        has_diagnostics: Boolean(attachedDiagnostics),
      });
      setResult({
        delivered: Boolean(data.delivered),
        deliveryError: data.deliveryError,
        plainSummary: summary,
      });
    } catch {
      trackEvent("generate_lead", {
        topic: activeTopic,
        area,
        seats,
        delivery_status: "network_fallback",
        has_diagnostics: Boolean(attachedDiagnostics),
      });
      // Fall back cleanly to prepared mailto brief if network drops.
      setResult({
        delivered: false,
        deliveryError: "The server connection failed; delivery could not be confirmed.",
        plainSummary: summary,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  if (result) {
    const mailtoSubject = encodeURIComponent(
      `[proc0] ${company || name} — ${activeTopic}`
    );
    const mailtoBody = encodeURIComponent(result.plainSummary);

    return (
      <div className="border border-success bg-surface p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-wider text-success-text font-semibold">
          {result.delivered
            ? "[OK] Request Received by Process Zero"
            : "[NOT DELIVERED] Init Checkup Brief Ready"}
        </p>
        <h3 className="mt-2 font-display text-xl font-semibold text-ink">
          {result.delivered
            ? `Thanks, ${name || "neighbor"} — Ethan has your note.`
            : `Thanks, ${name || "neighbor"} — send your brief with one click.`}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {result.delivered
            ? "Expect a direct, plain-English reply from Ethan Knowlton within one business day—no call centers or sales scripts."
            : "Automated delivery was not confirmed. Use the email-app button below to send this pre-filled summary to eknowlton@gmail.com, or copy it into any message."}
        </p>
        {!result.delivered && result.deliveryError && (
          <p role="status" className="mt-3 text-sm text-rose-300">
            Delivery detail: {result.deliveryError}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href={`mailto:eknowlton@gmail.com?subject=${mailtoSubject}&body=${mailtoBody}`}
            onClick={() =>
              trackEvent("contact_fallback_action", {
                action: "mailto",
                delivered: result.delivered,
              })
            }
            className="inline-flex items-center justify-center bg-accent px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
          >
            {result.delivered ? "Send Additional Note via Email" : "Open in Email App"}
          </a>
          <button
            type="button"
            onClick={() => {
              trackEvent("contact_fallback_action", {
                action: "copy_brief",
                delivered: result.delivered,
              });
              void handleCopy(result.plainSummary);
            }}
            className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-mute cursor-pointer"
          >
            {copied ? "Copied Brief ✓" : "Copy Brief"}
          </button>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-mute cursor-pointer"
          >
            Edit Details
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-hair bg-surface p-6 sm:p-8 space-y-5"
    >
      {/* Honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website-url">Website URL</label>
        <input
          id="contact-website-url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {attachedDiagnostics && (
        <div className="border border-accent/50 bg-paper p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-accent-text font-semibold">
              [ATTACHED] Pre-Checkup Findings Included
            </span>
            <button
              type="button"
              onClick={() => checkupCtx?.clearAttachments()}
              className="font-mono text-xs text-mute hover:text-ink cursor-pointer"
            >
              Remove
            </button>
          </div>
          <pre className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap font-mono text-xs text-ink-secondary">
            {attachedDiagnostics}
          </pre>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Your name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Miller"
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="contact-company"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Business / organization
          </label>
          <input
            id="contact-company"
            type="text"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="North Country Supply Co."
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-email"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Work email
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@company.com"
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="contact-phone"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Phone <span className="normal-case text-mute/70">(optional)</span>
          </label>
          <input
            id="contact-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(315) 555-0199"
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-area"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Location
          </label>
          <select
            id="contact-area"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option>Syracuse Metro</option>
            <option>Watertown / Fort Drum</option>
            <option>Oswego / Pulaski</option>
            <option>St. Lawrence / North Country</option>
            <option>Other Central NY</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="contact-seats"
            className="block font-mono text-xs uppercase tracking-wider text-mute"
          >
            Team size
          </label>
          <select
            id="contact-seats"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option>1–4 seats</option>
            <option>5–15 seats</option>
            <option>16–35 seats</option>
            <option>36–50 seats</option>
          </select>
        </div>
      </div>

      <div>
        <span className="block font-mono text-xs uppercase tracking-wider text-mute">
          Where should we start?
        </span>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TOPICS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setSelectedTopic(option);
                checkupCtx?.setPreferredTopic(option);
              }}
              className={`border px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                activeTopic === option
                  ? "border-accent bg-accent/10 text-accent-text font-medium"
                  : "border-hair bg-paper text-ink-secondary hover:border-mute"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-notes"
          className="block font-mono text-xs uppercase tracking-wider text-mute"
        >
          What&apos;s giving you trouble right now?{" "}
          <span className="normal-case text-mute/70">(optional)</span>
        </label>
        <textarea
          id="contact-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Third-party compliance review needs MFA + backups, our office printer keeps dropping, or nobody has touched our website since 2021."
          className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="border border-rose-400/50 bg-paper px-3 py-2.5 text-sm text-rose-300"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Preparing Request..." : "Request Init Checkup"}
        </button>
        <p className="font-mono text-xs text-mute">
          Direct reply from Ethan within 1 business day. Zero call centers.
        </p>
      </div>
    </form>
  );
}
