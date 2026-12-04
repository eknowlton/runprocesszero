# Process Zero (`proc0`) — Brand & Style Guide

> **Canonical Source:** Adapted directly from [process-zero-brand-kit/README.md](../process-zero-brand-kit/README.md), [tokens.css](../process-zero-brand-kit/style-guide/tokens.css), and [proc0-brand-guide.html](../process-zero-brand-kit/proc0-brand-guide.html).

---

## 1. Name, Story & Domain
- **Full Name:** Process Zero
- **Short Mark / Handle:** `proc0`
- **Active Domain:** `runprocesszero.01a.in` *(configured centrally in `landing/lib/site-config.ts`; planned future primary domain: `runprocesszero.com`)*; short alias / workspace: `proc0.dev` / `service.01a.in`
- **The Root Process Metaphor:** In Linux, the kernel kicks off a single root process (`init`, PID 1 right after kernel PID 0), and every service, daemon, and socket spawns from it as a child process. If that first process is messy, everything downstream inherits the headache. **Process Zero** sets up your security, networking, and software/web foundations cleanly from day one.
- **Mission Statement:**
  > "We build the root layer—friendly, rock-solid networks, zero-trust security, and dependable software—so every system you spin up starts clean and stays out of your way."

---

## 2. Voice Tenets & Copy Rules
1. **Human first, jargon second:** Explain complex systems like a helpful teammate over coffee—clear, honest, and never condescending, with just enough Linux wit to make engineers smile.
2. **Safe by default, never in the way:** Sensible guardrails (MFA, EDR, immutable backups) that keep threats out without locking your team out.
3. **Boringly reliable:** The best infrastructure is the kind you forget is even there because it never pages you at 3 a.m.

### Approved Slogans & Mottos
- **Hero / Primary:** *"Good tech starts from the ground up. Great tech starts at zero."*
- **Descriptive:** *"Friendly support, serious security, and networks that actually behave."*
- **Conversational:** *"We set up your root layer right, so your stack plays nice."*
- **Operations Motto:** *"No orphaned servers, no zombie tickets."*
- **Tagline / Swag:** *"Because everything else is just a child process."* · *"Start clean. Fork responsibly."*

### Guardrails
- **Avoid AI-template fluff:** No *"empowering", "cutting-edge", "AI-driven", "seamless", "synergy", "digital transformation"*, or fake enterprise claims.
- **Cyber insurance wording:** Always position `proc0/sec` as **cyber insurance readiness & technical controls management**. Never act as an insurance broker or claim 100% breach immunity.

---

## 3. Color Tokens (from `style-guide/tokens.css`)

| Token | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--paper` | Obsidian Root | `#0B0F17` | Primary dark canvas |
| `--ink` | Terminal White | `#F8FAFC` | Primary headlines & light print canvas |
| `--ink-secondary` | Slate Silver | `#CBD5E1` | Body copy on dark backgrounds |
| `--mute` | Muted Slate | `#94A3B8` | Captions, metadata, secondary labels |
| `--hair` | Bus Slate | `#1E293B` | `1px` structural grid lines & hairlines |
| `--accent` | Kernel Cyan | `#00E5FF` | Primary brand mark, active process nodes & CTAs |
| `--accent-text` | High-Contrast Cyan | `#7DF9FF` | Inline code, links, and `proc0` text on Obsidian |
| `--accent-light-bg` | Deepened Cyan | `#007799` | High-contrast cyan for light-background print/PDFs |
| `--success` | Daemon Mint | `#10B981` | Healthy status indicators & checkmarks |
| `--success-text` | Mint Text | `#6EE7B7` | Positive status text on Obsidian |

---

## 4. Typography & Layout Standards
- **Display:** `Space Grotesk` (500, 600, 700), tight tracking (`-0.025em`), `text-wrap: balance`.
- **Body:** `Inter` (400, 500, 600), `16px`, line-height `1.6`, max measure `65–68ch`.
- **Mono:** `JetBrains Mono` (400, 500, 600) for `proc0`, `proc0/sec`, `proc0/net`, `proc0/sys`, pricing numbers, and system specs.
- **Utilitarian Craft Rules:**
  - **Sharp geometry (`0px`–`2px` radius):** Avoid pill cards, blurred glassmorphism, or glowing neon background blobs.
  - **Structural hairlines:** Separate sections and cards with `1px solid #1E293B` rules rather than drop shadows.
  - **Signature Graphic:** The 3-branch Process Tree (`proc0` root ring spawning `proc0/sec`, `proc0/net`, `proc0/sys`).

---

## 5. Logo Assets
- **Raster Masters:** Located in [process-zero-brand-kit/logos/](../process-zero-brand-kit/logos/):
  - `proc0-primary-vertical.jpg` (Primary vertical lockup on Obsidian `#0B0F17`)
  - `proc0-horizontal-dark.jpg` (Horizontal dark lockup)
  - `proc0-icon-light.jpg` (Light-mode root-tree mark with `#007799` branches)
- **Clean Vector SVGs:** Located in [brand/logos/](./logos/) for crisp web, favicon, and print scaling:
  - `proc0-mark-dark.svg`
  - `proc0-mark-light.svg`
  - `proc0-lockup-horizontal.svg`
  - `proc0-lockup-vertical.svg`
