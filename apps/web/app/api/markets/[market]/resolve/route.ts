import { ApiError, resolveHistoricalMarket, toPublicError } from "@veil/api";
import { NextResponse } from "next/server";

import { readBoundedRequestText } from "../../../../../lib/server-request";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { readonly params: Promise<{ readonly market: string }> },
) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  try {
    const origin = request.headers.get("origin");
    if (origin !== null && origin !== new URL(request.url).origin) {
      throw new ApiError(
        "INVALID_REQUEST",
        "Cross-origin resolve requests are not allowed.",
        {
          status: 403,
        },
      );
    }
    if ((await readBoundedRequestText(request, 1)).length !== 0) {
      throw new ApiError(
        "INVALID_REQUEST",
        "Resolve accepts an empty body only.",
        { status: 400 },
      );
    }
    const { market } = await context.params;
    const result = await resolveHistoricalMarket(market);
    return NextResponse.json(result, {
      headers: { "cache-control": "no-store", "x-request-id": requestId },
    });
  } catch (error) {
    const failure = toPublicError(error, requestId);
    return NextResponse.json(failure.body, {
      status: failure.status,
      headers: { "cache-control": "no-store", "x-request-id": requestId },
    });
  }
}
