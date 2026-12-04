import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/checkup";
import { verifyEmailSecurity } from "@/lib/security-tools";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawDomain =
    typeof body === "object" &&
    body !== null &&
    "domain" in body &&
    typeof (body as { domain: unknown }).domain === "string"
      ? (body as { domain: string }).domain
      : "";

  const selector =
    typeof body === "object" &&
    body !== null &&
    "selector" in body &&
    typeof (body as { selector: unknown }).selector === "string"
      ? (body as { selector: string }).selector
      : undefined;

  const domain = normalizeDomain(rawDomain);
  if (!domain) {
    return NextResponse.json(
      { error: "Enter a valid public business domain (for example, northcountrysupply.com)." },
      { status: 400 }
    );
  }

  try {
    const report = await verifyEmailSecurity(domain, selector);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to verify email security records right now.",
      },
      { status: 400 }
    );
  }
}
