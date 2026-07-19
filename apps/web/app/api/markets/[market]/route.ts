import { ApiError, getMarketResponse, toPublicError } from "@veil/api";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { readonly params: Promise<{ readonly market: string }> },
) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  try {
    const { market } = await context.params;
    const position =
      new URL(request.url).searchParams.get("position") ?? undefined;
    const sequenceValue = process.env.TXLINE_REPLAY_SEQUENCE;
    const sequence =
      sequenceValue && /^[1-9]\d*$/u.test(sequenceValue)
        ? BigInt(sequenceValue)
        : undefined;
    const rpcUrl = process.env.SOLANA_RPC_URL;
    if (!rpcUrl) {
      throw new ApiError(
        "CONFIGURATION_ERROR",
        "The Solana RPC is not configured.",
        {
          status: 503,
        },
      );
    }
    const result = await getMarketResponse({
      rpcUrl,
      market,
      ...(position === undefined ? {} : { position }),
      ...(sequence === undefined ? {} : { sequence }),
    });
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
