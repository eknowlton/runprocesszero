"use client";

import { useState } from "react";

const SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "rb.gy",
  "is.gd",
  "cutt.ly",
  "tiny.cc",
]);

interface LinkAnalysis {
  valid: boolean;
  error?: string;
  protocol: string;
  hostname: string;
  path: string;
  flags: { level: "ok" | "warn" | "risk"; text: string }[];
}

function analyzeSuspiciousUrl(raw: string): LinkAnalysis {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: "Paste a link above to inspect it safely without clicking.",
      protocol: "",
      hostname: "",
      path: "",
      flags: [],
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      valid: false,
      error: "That does not look like a valid web URL.",
      protocol: "",
      hostname: "",
      path: "",
      flags: [],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const flags: LinkAnalysis["flags"] = [];

  if (parsed.protocol !== "https:") {
    flags.push({
      level: "warn",
      text: `Uses ${parsed.protocol} instead of HTTPS (unencrypted connection).`,
    });
  } else {
    flags.push({ level: "ok", text: "Uses HTTPS." });
  }

  if (parsed.username || parsed.password || trimmed.includes("@")) {
    flags.push({
      level: "risk",
      text: "Contains an '@' sign or embedded credentials—a classic phishing trick to hide the real destination domain.",
    });
  }

  if (host.includes("xn--")) {
    flags.push({
      level: "risk",
      text: "Uses Punycode (xn--) international characters, often used for lookalike domain spoofing.",
    });
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    flags.push({
      level: "risk",
      text: "Points directly to a raw IP address instead of a named business domain.",
    });
  }

  if (SHORTENERS.has(host)) {
    flags.push({
      level: "warn",
      text: `Uses a URL shortener (${host}) that hides the final destination.`,
    });
  }

  const labels = host.split(".");
  if (labels.length >= 4) {
    const baseDomain = labels.slice(-2).join(".");
    flags.push({
      level: "warn",
      text: `Deep subdomain chain detected. The actual owning domain is "${baseDomain}", not the prefix.`,
    });
  }

  if (flags.every((f) => f.level === "ok")) {
    flags.push({
      level: "ok",
      text: `No obvious URL-obfuscation tricks detected. Still confirm "${host}" is actually your vendor's official domain.`,
    });
  }

  return {
    valid: true,
    protocol: parsed.protocol,
    hostname: host,
    path: `${parsed.pathname}${parsed.search}`,
    flags,
  };
}

interface HeaderAnalysis {
  from?: string;
  replyTo?: string;
  returnPath?: string;
  spfStatus?: string;
  dkimStatus?: string;
  dmarcStatus?: string;
  mismatchWarning: boolean;
}

function extractDomainFromHeader(val: string | undefined): string {
  if (!val) return "";
  const m = val.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  return m?.[1]?.toLowerCase() ?? "";
}

function parseEmailHeaders(raw: string): HeaderAnalysis {
  // Unfold RFC 5322 folded headers
  const unfolded = raw.replace(/\r?\n[ \t]+/g, " ");
  const lines = unfolded.split(/\r?\n/);

  const findHeader = (name: string): string | undefined => {
    const prefix = `${name.toLowerCase()}:`;
    const match = lines.find((l) => l.toLowerCase().startsWith(prefix));
    return match ? match.slice(prefix.length).trim() : undefined;
  };

  const from = findHeader("From");
  const replyTo = findHeader("Reply-To");
  const returnPath = findHeader("Return-Path");
  const authResults = findHeader("Authentication-Results") ?? "";
  const receivedSpf = findHeader("Received-SPF") ?? "";

  const spfMatch =
    authResults.match(/\bspf=(pass|fail|softfail|neutral|none|temperror|permerror)\b/i) ??
    receivedSpf.match(/^(pass|fail|softfail|neutral|none)\b/i);
  const dkimMatch = authResults.match(/\bdkim=(pass|fail|none|temperror|permerror)\b/i);
  const dmarcMatch = authResults.match(/\bdmarc=(pass|fail|bestguesspass|none)\b/i);

  const fromDom = extractDomainFromHeader(from);
  const replyDom = extractDomainFromHeader(replyTo);
  const mismatchWarning = Boolean(fromDom && replyDom && fromDom !== replyDom);

  return {
    from,
    replyTo,
    returnPath,
    spfStatus: spfMatch?.[1]?.toLowerCase(),
    dkimStatus: dkimMatch?.[1]?.toLowerCase(),
    dmarcStatus: dmarcMatch?.[1]?.toLowerCase(),
    mismatchWarning,
  };
}

export function PhishingHeaderPanel() {
  const [urlInput, setUrlInput] = useState("");
  const [headersInput, setHeadersInput] = useState("");

  const linkReport = urlInput.trim() ? analyzeSuspiciousUrl(urlInput) : null;
  const headerReport = headersInput.trim()
    ? parseEmailHeaders(headersInput)
    : null;

  return (
    <div className="space-y-6">
      <div className="border border-hair bg-surface p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
          100% Browser-Local // Never Sent to Any Server
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold text-ink">
          Suspicious Link &amp; Email Header Inspector
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Got an unexpected invoice or login prompt? Paste the link (without
          opening it) or the raw email headers below. Everything runs purely in
          your browser—zero data leaves your computer.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Link inspector */}
        <div className="border border-hair bg-surface p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-ink">
            1. Suspicious Link Analyzer
          </h3>
          <p className="text-xs text-ink-secondary">
            Right-click a link in an email → <em>Copy link address</em> → paste
            here.
          </p>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://login.microsoftonline.com.verify-billing-account.example/..."
            className="w-full border border-hair bg-paper px-3 py-2.5 font-mono text-xs text-ink placeholder:text-mute/60 focus:border-accent focus:outline-none"
          />

          {linkReport && (
            <div className="border border-hair bg-paper p-4 space-y-3">
              {!linkReport.valid ? (
                <p className="text-xs text-rose-300 font-mono">
                  {linkReport.error}
                </p>
              ) : (
                <>
                  <div className="font-mono text-xs space-y-1 border-b border-hair pb-3">
                    <div>
                      <span className="text-mute">ACTUAL HOST: </span>
                      <span className="text-accent-text font-semibold break-all">
                        {linkReport.hostname}
                      </span>
                    </div>
                    <div>
                      <span className="text-mute">PATH: </span>
                      <span className="text-ink-secondary break-all">
                        {linkReport.path || "/"}
                      </span>
                    </div>
                  </div>
                  <ul className="space-y-2 text-xs">
                    {linkReport.flags.map((f, idx) => (
                      <li
                        key={idx}
                        className={
                          f.level === "risk"
                            ? "text-rose-300"
                            : f.level === "warn"
                              ? "text-amber-300"
                              : "text-success-text"
                        }
                      >
                        <span className="font-mono font-semibold mr-1.5">
                          [{f.level.toUpperCase()}]
                        </span>
                        {f.text}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>

        {/* Raw Email Header parser */}
        <div className="border border-hair bg-surface p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-ink">
            2. Raw Email Header Reader
          </h3>
          <p className="text-xs text-ink-secondary">
            In Outlook or Gmail, choose <em>View message source / Show original</em>{" "}
            and paste the top header block here.
          </p>
          <textarea
            rows={5}
            value={headersInput}
            onChange={(e) => setHeadersInput(e.target.value)}
            placeholder={`From: Vendor Billing <billing@trusted-vendor.com>\nReply-To: payments@unrelated-gmail-lookalike.com\nAuthentication-Results: spf=fail dkim=none dmarc=fail`}
            className="w-full border border-hair bg-paper px-3 py-2.5 font-mono text-xs text-ink placeholder:text-mute/50 focus:border-accent focus:outline-none"
          />

          {headerReport && (
            <div className="border border-hair bg-paper p-4 space-y-2.5 text-xs font-mono">
              {headerReport.mismatchWarning && (
                <div className="border border-rose-400/50 bg-rose-400/10 px-3 py-2 text-rose-300">
                  [RISK] From domain and Reply-To domain do NOT match. Common
                  invoice-fraud indicator.
                </div>
              )}
              <div>
                <span className="text-mute">FROM: </span>
                <span className="text-ink">{headerReport.from || "Not found"}</span>
              </div>
              <div>
                <span className="text-mute">REPLY-TO: </span>
                <span className="text-ink">
                  {headerReport.replyTo || "Same as From"}
                </span>
              </div>
              <div>
                <span className="text-mute">RETURN-PATH: </span>
                <span className="text-ink">
                  {headerReport.returnPath || "Not found"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-hair">
                <div>
                  <span className="text-mute block">SPF</span>
                  <span
                    className={
                      headerReport.spfStatus === "pass"
                        ? "text-success-text"
                        : headerReport.spfStatus
                          ? "text-rose-300"
                          : "text-mute"
                    }
                  >
                    {headerReport.spfStatus?.toUpperCase() || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-mute block">DKIM</span>
                  <span
                    className={
                      headerReport.dkimStatus === "pass"
                        ? "text-success-text"
                        : headerReport.dkimStatus
                          ? "text-rose-300"
                          : "text-mute"
                    }
                  >
                    {headerReport.dkimStatus?.toUpperCase() || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-mute block">DMARC</span>
                  <span
                    className={
                      headerReport.dmarcStatus === "pass"
                        ? "text-success-text"
                        : headerReport.dmarcStatus
                          ? "text-rose-300"
                          : "text-mute"
                    }
                  >
                    {headerReport.dmarcStatus?.toUpperCase() || "N/A"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
