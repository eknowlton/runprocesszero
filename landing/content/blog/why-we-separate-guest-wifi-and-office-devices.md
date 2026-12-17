---
title: "Why Your Guest Wi-Fi Should Never Share a Network with Billing PCs and Printers"
description: "How flat office networks turn a single infected visitor phone or smart TV into an office-wide headache—and how VLAN segmentation keeps your office boringly reliable."
date: "2026-11-24"
author: "Ethan Knowlton"
pillar: "proc0/net"
tags: ["Office Networking", "Wi-Fi", "Firewalls", "Local Audit"]
featured: false
relatedTool: "/tools?tool=office"
relatedToolLabel: "Open Office Checklist & Local LAN Audit Script"
---

Walk into a typical 12-person office, clinic, or auto shop and ask for the Wi-Fi password. Half the time, the same SSID and password taped near the front desk connects:

- Front-desk and billing workstations
- Network printers and scanners
- The receptionist's personal phone
- Waiting-room guests, delivery drivers, and the lobby smart TV

It works fine until one day a guest's compromised laptop probes local file shares, a flaky printer disappears off DHCP, or a consumer router from 2018 drops connections every Tuesday afternoon.

## What Flat Networks Actually Risk

On a single flat subnet (say `192.168.1.0/24` with zero isolation), every device on Wi-Fi and Ethernet can talk directly to every other device on the network. That creates three practical problems for small offices:

1. **Unnecessary lateral exposure:** A guest phone or smart thermostat has no business being able to scan ports on your accounting PC or NAS backup box.
2. **Mystery hardware & IP conflicts:** When someone plugs in an old Linksys extender under a desk, it starts handing out rogue DHCP leases and taking half the office offline.
3. **Zero visibility:** Without a business firewall and labeled switch ports, troubleshooting a slow VoIP call or dropping printer turns into guesswork.

## What Clean Network Segmentation Looks Like (`proc0/net`)

You do not need an enterprise data center to fix this. A properly configured business router/firewall, managed switch, and business access points separate traffic cleanly using **VLANs**:

| Network / VLAN | What Lives Here | Access Rules |
| :--- | :--- | :--- |
| **Corp / Staff** | Workstations, managed laptops, VoIP phones | Full internet + controlled access to printers/local server |
| **Printers & Office Gear** | Network printers, scanners, badge readers | Reachable from Staff VLAN only; no inbound internet |
| **Guest / BYOD** | Visitors, personal phones, lobby TVs | **Client isolation enabled**; internet-only, zero LAN visibility |

## 3 Quick Checks You Can Run in Your Office Today

1. **Check your gateway & exposed ports:** Our zero-dependency, read-only local script [`proc0_audit.py`](/tools/proc0_audit.py) checks your office router IP for risky open ports (`21`, `23`, `80`, `445`, `3389`, `8080`), tests DNS lookup speed, and verifies whether your workstation firewall is enabled—sending zero telemetry anywhere.
2. **Look in the network closet:** Are your ISP modem, firewall, switch, and printer cables labeled? Could someone trace where the lobby jack goes without unplugging things?
3. **Test guest isolation:** Connect a personal phone to your guest Wi-Fi and verify it cannot reach your router's admin login page (`192.168.x.1`) or discover office printers.

```bash
# Run a read-only local office LAN & workstation check:
python3 proc0_audit.py --lan
```

> [!TIP]
> Only run `--lan` network checks on networks and computers you own or have authorization to audit.

If your office network feels fragile, undocumented, or held together by mystery boxes in a closet, [book an Init Checkup](/#contact). Process Zero handles on-site networking, firewall setup, and workstation support across Syracuse, Oswego, Pulaski, Watertown, and Fort Drum.
