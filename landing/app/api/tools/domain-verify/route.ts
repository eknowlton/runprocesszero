import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/checkup";
import { verifyDomainOwnership } from "@/lib/security-tools";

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

  const domain = normalizeDomain(rawDomain);
  if (!domain) {
    return NextResponse.json(
      { error: "Enter a valid public domain (for example, northcountrysupply.com)." },
      { status: 400 }
    );
  }

  try {
    const report = await verifyDomainOwnership(domain);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to verify domain ownership records right now.",
      },
      { status: 400 }
    );
  }
}
