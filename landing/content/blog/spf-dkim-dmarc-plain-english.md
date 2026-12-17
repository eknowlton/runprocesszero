---
title: "SPF, DKIM, and DMARC Explained in Plain English (and Why Invoice Scams Rely on Missing Records)"
description: "How three small DNS text records stop scammers from sending fake invoices that look like they came from your company email—and how to set them up without breaking Microsoft 365, Google Workspace, or QuickBooks."
date: "2026-12-10"
author: "Ethan Knowlton"
pillar: "proc0/sec"
tags: ["Email Security", "SPF", "DMARC", "Microsoft 365", "Phishing"]
featured: true
relatedTool: "/tools?tool=email"
relatedToolLabel: "Run Free Email Security & SPF/DMARC Check"
---

If a scammer wants to trick one of your customers into paying a fake invoice, they do not necessarily have to break into your Microsoft 365 or Google Workspace mailbox first.

When a company domain is missing basic email authentication records, anyone on the internet can send an email with `From: billing@yourcompany.com` and hope the receiving mail server delivers it anyway. Most modern cyber-insurance applications and vendor security questionnaires now check these three DNS records automatically before they even schedule a call.

The good news: fixing this does not require buying new software. It comes down to three plain-text entries in your domain's DNS.

## The Three Records in Plain English

Think of **SPF**, **DKIM**, and **DMARC** like checking a return address, a wax seal, and instructions for what a post office should do with a forgery.

| Record | What It Does | Plain-English Analogy |
| :--- | :--- | :--- |
| **SPF** | Lists which mail servers are allowed to send mail as your domain | Approved sender list on the front desk |
| **DKIM** | Adds a cryptographic signature to every outgoing message | Tamper-evident wax seal from your real mail server |
| **DMARC** | Tells receiving mail servers what to do if SPF or DKIM fails | The rulebook: monitor, send to spam, or block outright |

> [!TIP]
> You can inspect your live MX, SPF lookup count, DKIM selectors, and DMARC policy in seconds using our free [Email Security Inspector & SPF/DMARC Builder](/tools?tool=email).

## 1. SPF: Your Approved Sender List

An **SPF (Sender Policy Framework)** record is a single `TXT` record on your root domain (`@`) that lists every service allowed to send email using your domain name.

For a typical 15-person office using Microsoft 365 and QuickBooks Online, it looks like this:

```txt
v=spf1 include:spf.protection.outlook.com include:_spf.intuit.com ~all
```

Two common mistakes break SPF on small-business domains:

1. **Having two `v=spf1` TXT records.** RFC rules allow only **one** SPF record per domain. If an old web developer added one years ago and someone added a second record later, mail servers can reject or ignore both.
2. **Exceeding the 10-DNS-lookup limit.** Every `include:` adds one or more DNS lookups behind the scenes. If your marketing tools, CRM, ticketing app, and billing software push your SPF record over 10 lookups, SPF fails with a `PermError`—even for legitimate mail.

## 2. DKIM: Proof the Email Wasn't Altered

**DKIM (DomainKeys Identified Mail)** signs each outgoing message with a private key held by your email provider (Microsoft 365, Google Workspace, Mailchimp, etc.). Receiving servers verify that signature against a public key published in your DNS as a `TXT` or `CNAME` record.

Why DKIM matters even when SPF is configured:
- When a customer forwards your email or routes it through a mailing list, SPF often breaks because the forwarding server IP is not in your SPF list.
- **DKIM survives forwarding** as long as the message body and signed headers stay intact.

## 3. DMARC: The Rulebook (Start With `p=none`, Never `p=reject` Blindly)

Without **DMARC**, SPF and DKIM are just hints. DMARC lives at `_dmarc.yourdomain.com` and tells Gmail, Outlook, and corporate mail gateways how strictly to enforce the other two checks:

- **`p=none`** — Monitor only. Do not block anything yet, and send daily summary reports (`rua=`) so you can spot forgotten payroll or invoicing apps before tightening rules.
- **`p=quarantine`** — Send unauthenticated messages claiming to be from your domain to the Spam / Junk folder.
- **`p=reject`** — Block unauthenticated spoofing outright.

> [!WARNING]
> Jumping straight to `p=reject` before inventorying your accounting, CRM, copier scan-to-email, and website contact forms can block real business emails. Run `p=none` for two weeks first, review what is sending on your behalf, then move to `quarantine` or `reject`.

## A Safe 4-Step Rollout Order

1. **Test what is already live.** Run your domain through our [Email Security Inspector](/tools?tool=email) or the [Combined Checkup](/checkup).
2. **List every legitimate sender.** Check Microsoft 365 / Google Workspace, QuickBooks, Mailchimp or Constant Contact, HubSpot, and your website's contact form mailer.
3. **Consolidate into one clean SPF record and enable DKIM** in your mail provider's admin portal.
4. **Publish DMARC at `p=none`** first, confirm clean alignment for 1–2 weeks, and then step up to `p=quarantine` or `p=reject`.

If you'd rather not touch DNS records between billing runs, [book an Init Checkup](/#contact) and we will audit your mail flow, clean up your DNS, and verify every sender without disrupting Monday morning email.
