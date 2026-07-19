import { getPublicConfig } from "@veil/api/config";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json(getPublicConfig(), {
    headers: { "cache-control": "public, max-age=300" },
  });
}
