import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/checkup";
import { runMarketingAudit } from "@/lib/marketing-audit";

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
      { error: "Enter a valid public website domain (for example, yourcompany.com)." },
      { status: 400 }
    );
  }

  try {
    const report = await runMarketingAudit(domain);
    return NextResponse.json(report, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to audit this website right now.",
      },
      { status: 400 }
    );
  }
}
