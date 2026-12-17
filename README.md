# Process Zero (`proc0`)

**Process Zero (`proc0`)** is a solo-operated Managed Service Provider (MSP), cybersecurity readiness, and web operations firm serving small and mid-sized businesses (5–50 seats) along the **I-81 corridor** in Central and Northern New York (Syracuse, Oswego, Pulaski, Watertown, and Fort Drum).

> *"Good tech starts from the ground up. Great tech starts at zero."*

This repository holds the Next.js marketing site and free client security tools (`landing/`), the standalone local office network audit CLI (`tools/`), brand identity assets (`brand/` and `process-zero-brand-kit/`), and SMB outreach/sales materials (`marketing/`).

---

## Repository Layout

```text
.
├── .github/workflows/       # GitHub Actions CI/CD to Cloudflare Workers (on push to master)
├── brand/                   # Brand & style guide + vectorized proc0 SVG marks
├── landing/                 # Next.js 16 (App Router) website, free web tools & Worker config
│   ├── app/                 # Pages (/, /tools, /checkup, /blog) & API route handlers
│   ├── components/          # UI sections, forms, blog UI, and interactive tool panels
│   ├── content/blog/        # Markdown blog posts with YAML frontmatter
│   ├── lib/                 # Edge-safe DoH, RDAP, HTTPS/header inspection, blog & analytics helpers
│   ├── public/tools/        # Downloadable copy of proc0_audit.py served at /tools/proc0_audit.py
│   ├── open-next.config.ts  # OpenNext Cloudflare adapter configuration
│   └── wrangler.jsonc       # Cloudflare Worker configuration (runprocesszero-landing)
├── marketing/               # SMB one-pager, outreach templates & readiness checklist
├── process-zero-brand-kit/  # Canonical brand manual HTML, tokens.css, copy & logo masters
└── tools/                   # Standalone zero-dependency Python 3 local audit CLI
```

---

## Landing Page & Web Routes (`landing/`)

Built with **Next.js 16.4.6** (App Router + Turbopack), **React 19**, and **Tailwind CSS v4**, styled from `process-zero-brand-kit/style-guide/tokens.css` (`Space Grotesk`, `Inter`, `JetBrains Mono`, Obsidian Root `#0B0F17`, Kernel Cyan `#00E5FF`, Daemon Mint `#10B981`).

### Pages
- **`/`** ([landing/app/page.tsx](landing/app/page.tsx)) — Main landing page:
  - Hero & solo-operator I-81 corridor spec card
  - Quick **5-Second Domain Trust Check** (`#check`, powered by `/api/domain-check`)
  - **Free Business Security Tools** directory (`#tools`) linking directly to every web tool
  - **Three Core Pillars** (`proc0/sec`, `proc0/net`, `proc0/sys`) & Process-Tree SVG diagram
  - Trust Pledge, straight-answer FAQ, transparent flat-rate pricing, 10-point interactive readiness checklist, and Init Checkup contact form (`#contact`)
- **`/tools`** ([landing/app/tools/page.tsx](landing/app/tools/page.tsx)) — **Free Business Tools Hub** (defaults to the **Executive Summary** tool, with deep links via `?tool=summary|domain|email|web|marketing|phishing|passphrase|office`)
- **`/checkup`** ([landing/app/checkup/page.tsx](landing/app/checkup/page.tsx)) — **Combined Readiness Checkup** (full domain/email/web report + JSON/Markdown/PDF export + `proc0_audit.py` download + 10-point internal scorecard)
- **`/blog` & `/blog/[slug]`** ([landing/app/blog/page.tsx](landing/app/blog/page.tsx), [landing/app/blog/[slug]/page.tsx](landing/app/blog/[slug]/page.tsx)) — **Markdown Blog (`proc0/log`)** managed from `.md` files in `landing/content/blog/`, featuring pillar/tag/search filtering, table of contents, JSON-LD `Article` metadata, related posts, free-tool CTAs, and an RSS 2.0 feed at `/blog/rss.xml`.
  - Add a new post by creating `landing/content/blog/<slug>.md` with YAML frontmatter (`title`, `description`, `date`, `pillar`, `tags`, optional `updated`, `featured`, `draft`, `relatedTool`, `relatedToolLabel`).

### API Endpoints (Cloudflare Workers Compatible)
All server-side checks use Web-standard `fetch`, DNS-over-HTTPS (Cloudflare DoH with Google DoH fallback), and strict SSRF protections blocking private/loopback/reserved IP ranges:
- `POST` / `GET` `/api/domain-check` — Fast 5-second public trust score (`SPF`, `DMARC`, `MX`, `HTTPS/HSTS`, `NS`)
- `POST /api/checkup` — Combined pillar checkup (`MX`, `SPF`, `DMARC`, `DKIM`, `MTA-STS`, `NS`, `CAA`, passive remote-access DNS, `HTTPS`, redirect, security headers)
- `POST /api/tools/executive-summary` — Runs domain, email, and website checks together and returns a plain-English executive summary and prioritized action list
- `POST /api/tools/email-report` — Generates and emails the Executive Summary report (plus Process Zero overview & contact details) via Resend, with a pre-filled `mailto:` fallback if mail isn't configured
- `POST /api/tools/domain-verify` — Live RDAP registry lookup (registrar, expiration date, transfer lock, DNSSEC) + `NS`, `CAA`, and passive remote-access subdomain exposure
- `POST /api/tools/email-check` — Live `MX`, `SPF` (with 10-lookup RFC counter), `DMARC`, standard + custom `DKIM` selector lookup, `MTA-STS`, and `BIMI`
- `POST /api/tools/web-check` — Live `HTTPS` verification, `http://` → `https://` redirect check, and `A`–`F` browser security header grading
- `POST /api/tools/marketing-audit` — On-page SEO snapshot, visible homepage terms, up to eight sampled internal links, and a public nginx/Apache/PHP version lifecycle check; backlink counts require external search-index data
- `POST /api/contact` — Validates contact/Init Checkup inquiries (with honeypot spam check) and forwards via Resend (`RESEND_API_KEY`) and/or `CONTACT_WEBHOOK_URL`

---

## Free Tools for Clients & Business Owners

Business owners can run these tools for free without creating an account:

### 1. Browser Web UI Tools (`/tools` & `/checkup`)
0. **Executive Summary (`/tools` — Default First Tool)**
   - Runs Domain, Email, and Website checks together and explains the results in simple, non-technical terms—showing an overall score, area snapshots, and a prioritized "What to fix first" list.
1. **Domain Ownership & Lock Verification (`/tools?tool=domain`)**
   - Checks official RDAP registry data for registrar name, expiration countdown, `clientTransferProhibited` transfer lock, DNSSEC, nameserver redundancy, CAA SSL locks, and exposed remote-access subdomains (`vpn.`, `remote.`, `rdp.`, `citrix.`, `ftp.`, `mail.`).
2. **Email Security Inspector & SPF/DMARC Builder (`/tools?tool=email`)**
   - Checks `MX` mail host, counts `SPF` DNS lookups against the 10-lookup limit, verifies `DMARC` policy (`p=none` vs `quarantine`/`reject`), and tests standard or custom `DKIM` selectors.
   - Includes a **100% client-side SPF & DMARC DNS Record Builder** supporting Microsoft 365, Google Workspace, Zoho, Mailchimp, Constant Contact, QuickBooks/Intuit, and HubSpot.
3. **Website SSL & Security Headers Grader (`/tools?tool=web`)**
   - Verifies HTTPS trust, HTTP-to-HTTPS redirects, `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Powered-By` leaks, `robots.txt`, and `security.txt`.
4. **Website Growth Audit (`/tools?tool=marketing`)**
   - Reviews homepage title and description, H1 structure, mobile viewport, image alt attributes, visible word counts, and common on-page terms; checks up to eight same-host internal links for HTTP errors.
   - If the site exposes an nginx, Apache HTTP Server, or PHP version, compares it with public release-lifecycle data and suggests updating unsupported or outdated versions. It does not test for vulnerabilities or retrieve exploit information.
   - Does not claim keyword rankings, search volume, traffic, or backlink counts; those require search-console or third-party index data.
5. **Suspicious Link & Email Header Reader (`/tools?tool=phishing`)** *(100% browser-local)*
   - Inspects pasted links without clicking (flags Punycode `xn--`, raw IP URLs, `@` credential tricks, URL shorteners, and deep subdomain spoofing) and reads pasted email headers (`Authentication-Results`, `From` vs `Reply-To` domain mismatches).
6. **Passphrase & Wi-Fi Key Generator (`/tools?tool=passphrase`)** *(100% browser-local)*
   - Uses `crypto.getRandomValues()` in the browser to generate 4–6 word admin passphrases and 20-character WPA2/WPA3 Wi-Fi keys.
7. **10-Point Office & Compliance Readiness Scorecard (`/tools?tool=office` or `/#process`)**
   - Interactive internal self-check covering MFA, former-staff offboarding, managed EDR/MDR, tested M365 backups, patching, segmented Wi-Fi, and domain ownership.

### 2. Local Office Network & PC Audit Script (`tools/proc0_audit.py`)
Because an internet web app cannot inspect a private office LAN, clients or technicians can download [tools/proc0_audit.py](tools/proc0_audit.py) (also hosted at `/tools/proc0_audit.py`) and run it locally on **Windows, macOS, or Linux** with Python 3 (zero external packages required):

```bash
# Run full Email, Website, TLS Cert Expiry & Local Office LAN check:
python3 tools/proc0_audit.py --domain yourcompany.com --lan

# Check local office router/gateway, DNS speed, OS firewall & disk only:
python3 tools/proc0_audit.py --lan

# Export plain-English Markdown and JSON reports:
python3 tools/proc0_audit.py --domain yourcompany.com --lan --markdown office-report.md --json office-report.json
```

> **Safety note:** `proc0_audit.py` is strictly read-only, sends no telemetry, and should only be run with `--lan` on networks and computers you own or have authorization to audit. See [tools/README.md](tools/README.md) for details.

---

## Local Development, Lint & Build

### Prerequisites
- **Node.js 22+** (tested locally with Node 24) and `npm`
- **Python 3.9+** (optional, for running `tools/proc0_audit.py`)

### Domain Configuration
The active domain is centralized in [landing/lib/site-config.ts](landing/lib/site-config.ts) (currently set to **`runprocesszero.com`**, with `NEXT_PUBLIC_SITE_DOMAIN` also set in [landing/wrangler.jsonc](landing/wrangler.jsonc)). Update `DEFAULT_SITE_DOMAIN` in `landing/lib/site-config.ts` (and `wrangler.jsonc`) to change it.

### Commands (run inside `landing/` or with `--prefix landing`)

```bash
cd landing
npm install

# Start local dev server (http://localhost:3000)
npm run dev

# Run ESLint
npm run lint

# Run TypeScript typecheck
./node_modules/.bin/tsc --noEmit

# Production Next.js build (requires internet access to fetch Google Fonts)
npm run build
```

---

## Deployment (Cloudflare Workers via OpenNext)

The `landing/` app is configured to run on **Cloudflare Workers** (`runprocesszero-landing`) using `@opennextjs/cloudflare` and `wrangler`:

- **Config files:** [landing/wrangler.jsonc](landing/wrangler.jsonc) and [landing/open-next.config.ts](landing/open-next.config.ts)
- **Automated CI/CD:** Pushing to `master` triggers [.github/workflows](.github/workflows), which runs `npm ci`, `npm run lint`, and `npm run deploy` (`opennextjs-cloudflare build && opennextjs-cloudflare deploy`).
  - Required GitHub repository secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- **Manual Deploy:** Authenticate Wrangler locally (`npx wrangler login`) and run:
  ```bash
  cd landing
  npm run deploy
  ```

### Contact Form Email & Webhook Configuration
Set `RESEND_API_KEY` as a Cloudflare Worker secret (never commit it or store it as a plaintext var):

```bash
cd landing
npx wrangler secret put RESEND_API_KEY --name runprocesszero-landing
```

Optional Wrangler variables in [landing/wrangler.jsonc](landing/wrangler.jsonc):
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` — Google Analytics 4 measurement ID (currently `G-55WRF7RPTL`)
- `CONTACT_TO_EMAIL` — Destination inbox for Init Checkup form submissions
- `CONTACT_FROM_EMAIL` — Verified sender address in Resend (e.g., `Process Zero <noreply@runprocesszero.com>`)
- `CONTACT_WEBHOOK_URL` — Optional webhook endpoint (set as a Worker secret if it contains a bearer/secret token)

---

## Brand & Marketing Assets
- **Brand Guide & Vector Marks:** [brand/STYLE_GUIDE.md](brand/STYLE_GUIDE.md) and [brand/logos/](brand/logos/)
- **Original Brand Kit:** [process-zero-brand-kit/README.md](process-zero-brand-kit/README.md) and [process-zero-brand-kit/proc0-brand-guide.html](process-zero-brand-kit/proc0-brand-guide.html)
- **Marketing Collateral:**
  - [marketing/ONE_PAGER_SMB.md](marketing/ONE_PAGER_SMB.md) — Printable SMB sales sheet & pricing overview
  - [marketing/OUTREACH_TEMPLATES.md](marketing/OUTREACH_TEMPLATES.md) — Warm, cold, and post-checkup email templates
  - [marketing/READINESS_CHECKLIST.md](marketing/READINESS_CHECKLIST.md) — 10-point office & compliance readiness leave-behind
