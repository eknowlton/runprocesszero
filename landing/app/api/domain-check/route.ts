import { NextRequest, NextResponse } from "next/server";
import { normalizeDomainInput, runDomainTrustCheck } from "@/lib/domain-check";

export async function GET(request: NextRequest) {
  const domainParam = request.nextUrl.searchParams.get("domain") ?? "";
  return handleLookup(domainParam);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { domain?: unknown };
    const domain = typeof body?.domain === "string" ? body.domain : "";
    return handleLookup(domain);
  } catch {
    return NextResponse.json(
      { error: "Invalid request body. Send JSON with a domain field." },
      { status: 400 }
    );
  }
}

async function handleLookup(rawDomain: string) {
  const normalized = normalizeDomainInput(rawDomain);
  if (!normalized) {
    return NextResponse.json(
      {
        error:
          "Enter a valid public business domain such as northcountrysupply.com (no local or IP addresses).",
      },
      { status: 400 }
    );
  }

  try {
    const report = await runDomainTrustCheck(normalized);
    return NextResponse.json(report, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to complete live DNS lookup right now.";
    return NextResponse.json(
      { error: `Live lookup failed for ${normalized}: ${message}` },
      { status: 502 }
    );
  }
}
