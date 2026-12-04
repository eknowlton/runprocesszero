"use client";

import { useState } from "react";
import { CopyTextButton } from "@/components/tools/ToolUiPrimitives";

const WORD_LIST = [
  "anchor", "apple", "apron", "atlas", "badge", "baker", "barley", "beacon",
  "birch", "bluff", "boulder", "branch", "brass", "breeze", "bridge", "brook",
  "bucket", "cabin", "cable", "canyon", "carbon", "cedar", "chalk", "cider",
  "cliff", "clock", "clover", "cobalt", "compass", "copper", "coral", "corner",
  "county", "crane", "creek", "crest", "cypress", "depot", "dock", "drift",
  "eagle", "ember", "engine", "falcon", "ferry", "field", "filter", "flint",
  "forest", "forge", "fountain", "frost", "gable", "garden", "granite", "gravel",
  "harbor", "harvest", "hazel", "hemlock", "heron", "hollow", "horizon", "iron",
  "island", "kernel", "kettle", "lantern", "larch", "laurel", "ledge", "linden",
  "lumber", "maple", "marble", "meadow", "miller", "mineral", "mirror", "monarch",
  "mortar", "north", "oak", "orchard", "osprey", "otter", "outlet", "paddle",
  "pasture", "pebble", "penny", "perch", "picket", "pine", "pioneer", "plank",
  "plaza", "plumb", "pocket", "poplar", "porch", "porter", "prairie", "prism",
  "quarry", "quartz", "quiver", "radish", "raft", "rail", "ranch", "ranger",
  "rapids", "raven", "redwood", "ridge", "ripple", "river", "robin", "rocket",
  "rowan", "rudder", "saddle", "salmon", "sand", "sapling", "sawmill", "scout",
  "shale", "shelter", "shingle", "signal", "silver", "slate", "sparrow", "spruce",
  "stable", "station", "steamer", "stone", "stream", "summit", "switch", "sycamore",
  "tackle", "tamarack", "thistle", "timber", "trail", "transit", "trestle", "trout",
  "tugboat", "tunnel", "turnpike", "valley", "verge", "vessel", "walnut", "warden",
  "watch", "water", "weaver", "wharf", "wheat", "wheel", "willow", "window",
  "winter", "wrench", "yarrow", "zenith",
];

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let val = 0;
  do {
    crypto.getRandomValues(buf);
    val = buf[0] ?? 0;
  } while (val >= limit);
  return val % max;
}

function generatePassphrase(wordCount: number, addDigit: boolean): string {
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    words.push(WORD_LIST[randomInt(WORD_LIST.length)] ?? "pine");
  }
  if (addDigit) {
    words.push(String(10 + randomInt(90)));
  }
  return words.join("-");
}

function generateWifiKey(length: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[randomInt(chars.length)] ?? "A";
  }
  return out;
}

export function PassphraseToolPanel() {
  const [wordCount, setWordCount] = useState(5);
  const [addNumber, setAddNumber] = useState(true);
  const [passphrase, setPassphrase] = useState("");
  const [wifiKey, setWifiKey] = useState("");

  const entropyBits = Math.round(
    wordCount * Math.log2(WORD_LIST.length) + (addNumber ? Math.log2(90) : 0)
  );

  return (
    <div className="border border-hair bg-surface p-6 sm:p-8 space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-accent-text">
          100% Offline Crypto // crypto.getRandomValues()
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold text-ink">
          Business Passphrase &amp; Wi-Fi Key Generator
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Generated locally inside your browser—never transmitted or logged.
          Ideal for router admin accounts, guest Wi-Fi keys, and Microsoft 365
          master logins.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="border border-hair bg-paper p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase text-mute">
              Human-Readable Admin Passphrase
            </span>
            <span className="font-mono text-xs text-success-text">
              ~{entropyBits} bits entropy
            </span>
          </div>

          <div className="border border-hair bg-surface px-4 py-3 font-mono text-base text-accent-text break-all">
            {passphrase || "Click Generate for a fresh local passphrase"}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="font-mono text-xs text-mute flex items-center gap-2">
              Words:
              <select
                value={wordCount}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setWordCount(n);
                  setPassphrase(generatePassphrase(n, addNumber));
                }}
                className="border border-hair bg-surface px-2 py-1 text-ink"
              >
                <option value={4}>4</option>
                <option value={5}>5</option>
                <option value={6}>6</option>
              </select>
            </label>

            <label className="font-mono text-xs text-mute flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={addNumber}
                onChange={(e) => {
                  setAddNumber(e.target.checked);
                  setPassphrase(generatePassphrase(wordCount, e.target.checked));
                }}
                className="accent-[#00e5ff]"
              />
              Add 2-digit number
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPassphrase(generatePassphrase(wordCount, addNumber))}
              className="bg-accent px-4 py-2 text-xs font-semibold text-paper hover:bg-accent-text cursor-pointer"
            >
              Generate New Passphrase
            </button>
            {passphrase && (
              <CopyTextButton text={passphrase} label="Copy Passphrase" />
            )}
          </div>
        </div>

        <div className="border border-hair bg-paper p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase text-mute">
              20-Char Wi-Fi / Service Key
            </span>
            <span className="font-mono text-xs text-success-text">
              WPA2/WPA3 Ready
            </span>
          </div>

          <div className="border border-hair bg-surface px-4 py-3 font-mono text-base text-ink break-all">
            {wifiKey || "Click Generate for a fresh local Wi-Fi key"}
          </div>

          <p className="text-xs leading-relaxed text-ink-secondary">
            Use separate passphrases for your office staff Wi-Fi and guest
            Wi-Fi, and store admin credentials in a business password manager
            like Bitwarden or 1Password—never in a shared spreadsheet.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setWifiKey(generateWifiKey(20))}
              className="bg-accent px-4 py-2 text-xs font-semibold text-paper hover:bg-accent-text cursor-pointer"
            >
              Generate New Wi-Fi Key
            </button>
            {wifiKey && <CopyTextButton text={wifiKey} label="Copy Key" />}
          </div>
        </div>
      </div>
    </div>
  );
}
