import {
  ApiError,
  createDemoSession,
  parseAddress,
  parseDemoSessionRequest,
  toPublicError,
  verifyDemoSessionOwnership,
} from "@veil/api";
import { NextResponse } from "next/server";

import { enforceDemoRateLimit } from "../../../../lib/demo-rate-limit";
import {
  enforceSameOriginRequest,
  readBoundedRequestText,
} from "../../../../lib/server-request";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  try {
    enforceSameOriginRequest(request, {
      requireOrigin: process.env.VEIL_NETWORK === "devnet",
    });
    const body = await readBoundedRequestText(request, 2_048);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch (error) {
      throw new ApiError(
        "INVALID_REQUEST",
        "The request body must be valid JSON.",
        {
          status: 400,
          cause: error,
        },
      );
    }
    const sessionRequest = parseDemoSessionRequest(parsed);
    const recipient = parseAddress(sessionRequest.recipient);
    await verifyDemoSessionOwnership(
      recipient,
      sessionRequest.requestId,
      sessionRequest.ownershipSignature,
    );
    enforceDemoRateLimit(request, recipient);
    const result = await createDemoSession(sessionRequest);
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
