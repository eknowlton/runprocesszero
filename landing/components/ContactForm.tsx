"use client";

import { useState } from "react";

type InquiryTopic =
  | "Init Checkup (IT + Security + Web)"
  | "Cyber Insurance Readiness (proc0/sec)"
  | "Office Network & Hardware (proc0/net)"
  | "Website Care or Build (proc0/sys)";

export function ContactForm() {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [area, setArea] = useState("Syracuse Metro");
  const [seats, setSeats] = useState("5–15 seats");
  const [topic, setTopic] = useState<InquiryTopic>(
    "Init Checkup (IT + Security + Web)"
  );
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
  }

  if (submitted) {
    const mailtoSubject = encodeURIComponent(
      `[proc0 Init Checkup] ${company || name} — ${topic}`
    );
    const mailtoBody = encodeURIComponent(
      `Name: ${name}\nCompany: ${company}\nArea: ${area}\nTeam Size: ${seats}\nFocus: ${topic}\n\nNotes:\n${notes}`
    );

    return (
      <div className="border border-success bg-surface p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-wider text-success-text font-semibold">
          [OK] Init Checkup Request Prepared
        </p>
        <h3 className="mt-2 font-display text-xl font-semibold text-ink">
          Thanks, {name || "neighbor"}.
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          This starter site doesn&apos;t have an outbound mail backend wired up
          yet. Click below to send this pre-filled note directly in your email
          app, or call/text directly.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href={`mailto:hello@runprocesszero.com?subject=${mailtoSubject}&body=${mailtoBody}`}
            className="inline-flex items-center justify-center bg-accent px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text"
          >
            Open in Email App
          </a>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="inline-flex items-center justify-center border border-hair bg-paper px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-mute cursor-pointer"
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

      <div className="grid gap-4 sm:grid-cols-3">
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
          {(
            [
              "Init Checkup (IT + Security + Web)",
              "Cyber Insurance Readiness (proc0/sec)",
              "Office Network & Hardware (proc0/net)",
              "Website Care or Build (proc0/sys)",
            ] as const
          ).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTopic(option)}
              className={`border px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                topic === option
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
          placeholder="e.g., Cyber insurance renewal needs MFA + backups, our office printer keeps dropping, or nobody has touched our website since 2021."
          className="mt-1.5 w-full border border-hair bg-paper px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
        <button
          type="submit"
          className="inline-flex items-center justify-center bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-accent-text cursor-pointer"
        >
          Request Init Checkup
        </button>
        <p className="font-mono text-xs text-mute">
          Direct reply within 1 business day. Zero call centers.
        </p>
      </div>
    </form>
  );
}
