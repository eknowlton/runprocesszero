import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain, runDomainCheckup } from "@/lib/checkup";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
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
      {
        error:
          "Please enter a valid public business domain (for example, northcountrysupply.com).",
      },
      { status: 400 }
    );
  }

  try {
    const report = await runDomainCheckup(domain);
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not complete checkup for that domain.",
      },
      { status: 400 }
    );
  }
}
