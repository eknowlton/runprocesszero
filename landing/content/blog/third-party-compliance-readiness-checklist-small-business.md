---
title: "What Cyber Insurers and Big Clients Actually Check on Your 10-Point IT Audit"
description: "A plain-English breakdown of the technical controls behind third-party compliance questionnaires, cyber-insurance renewals, and enterprise vendor onboarding for 5–50 seat offices."
date: "2026-12-02"
author: "Ethan Knowlton"
pillar: "proc0/sec"
tags: ["Compliance", "Cyber Insurance", "MFA", "Backups", "EDR"]
featured: false
relatedTool: "/checkup"
relatedToolLabel: "Run the Combined Readiness Checkup"
---

Small and mid-sized businesses rarely wake up excited to read a 40-question third-party security questionnaire. Usually, it arrives because:

- Your **cyber-insurance renewal** suddenly demands proof of MFA, endpoint monitoring, and immutable backups.
- A **hospital, prime contractor, manufacturer, or municipal client** asks you to verify your security controls before renewing a vendor agreement.

The frustrating part is that many questionnaires use vague enterprise wording when the underlying technical checks for a 10–40 person office are straightforward.

## The Controls Reviewers Look For First

Across most SMB cyber-insurance applications and vendor assessments, reviewers focus on the same core technical foundations:

### 1. MFA on Every Email and Admin Account
"We have MFA on the owner's account" no longer passes. Reviewers expect multi-factor authentication enforced across **all** Microsoft 365 or Google Workspace mailboxes, VPNs, accounting portals, and admin logins—with legacy IMAP/POP protocols disabled where possible.

### 2. Managed EDR/MDR Beyond Basic Built-In Antivirus
Standard signature antivirus catches yesterday's known files. **Endpoint Detection and Response (EDR/MDR)** watches behavior—suspicious PowerShell commands, credential dumping, unusual lateral movement—and isolates a workstation before ransomware spreads across shared drives.

### 3. Immutable Cloud & Off-Site Backups (With Tested Restores)
Syncing files to OneDrive or having a USB drive plugged into the office server is **not** an immutable backup. If an attacker or disgruntled user deletes files, sync replicates the deletion. True readiness requires:

- Automated Microsoft 365 / Google Workspace backups stored in a separate tenant/vault
- Off-site immutable server backups that cannot be encrypted or deleted by local admin credentials
- Periodic **test restores** so you know recovery actually works before an outage

### 4. Clean Offboarding & Patch Cadence
Two common audit failures in small offices:
- Former employees who still have active logins in shared folders, payroll, or remote access tools.
- Unpatched Windows workstations, browsers, and PDF viewers sitting months behind security updates.

### 5. Public Email & Website Hygiene
Many insurers and vendor risk platforms now scan your domain automatically before you even submit the PDF:
- Is **SPF + DKIM + DMARC** configured properly?
- Does your website force **HTTPS** with valid TLS and basic browser security headers?
- Are raw remote-desktop ports (`rdp.yourdomain.com`, port `3389`) exposed directly to the public internet?

> [!IMPORTANT]
> No IT provider can promise 100% immunity from cyber incidents. What structured technical controls do is eliminate the easy gaps that attackers automate—and give you verifiable documentation for third-party compliance reviews.

## Check Your Own Readiness Before Sending the Form Back

You can verify both halves of this picture today without creating an account:

1. **Public outside-in scan:** Run your domain through our [Combined Readiness Checkup](/checkup) to test email spoofing records, DNS perimeter exposure, SSL, and browser headers.
2. **Internal 10-point scorecard:** Use our interactive [10-Point Readiness Checklist](/#process) (or the [Office Checklist tab](/tools?tool=office)) to flag any gaps around MFA, EDR, offboarding, backups, and Wi-Fi segmentation.
3. **Local office LAN & PC script:** Download our read-only Python audit script [`proc0_audit.py`](/tools/proc0_audit.py) to check your local gateway ports, OS firewall status, and DNS speed from inside your office network.

If you have a compliance questionnaire or insurance renewal sitting on your desk right now, [send us a note](/#contact) and attach your pre-checkup results. We will give you an honest, plain-English plan to close the real gaps—not sell you bloated enterprise tools you don't need.
