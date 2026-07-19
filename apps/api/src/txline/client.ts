import type { TxlineStatValidationResponse } from "@veil/client";

import { ApiError } from "../errors";
import { parseTxlineValidationResponse } from "./schema";

export interface TxlineClientConfig {
  readonly baseUrl: string;
  readonly guestJwt: string;
  readonly apiToken: string;
  readonly timeoutMs?: number;
}

async function readBoundedResponseText(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const declaredLength = response.headers.get("content-length");
  if (
    declaredLength !== null &&
    /^\d+$/u.test(declaredLength) &&
    Number(declaredLength) > maxBytes
  ) {
    throw new RangeError("response exceeds the byte limit");
  }
  if (response.body === null) throw new TypeError("response body is missing");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    let chunk = await reader.read();
    while (!chunk.done) {
      total += chunk.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new RangeError("response exceeds the byte limit");
      }
      text += decoder.decode(chunk.value, { stream: true });
      chunk = await reader.read();
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function validationUrl(
  baseUrl: string,
  fixtureId: bigint,
  sequence: bigint,
): URL {
  const url = new URL("/api/scores/stat-validation", baseUrl);
  url.searchParams.set("fixtureId", fixtureId.toString());
  url.searchParams.set("seq", sequence.toString());
  url.searchParams.set("statKeys", "1,2");
  return url;
}

export async function fetchTxlineFinalScoreProof(
  config: TxlineClientConfig,
  fixtureId: bigint,
  sequence: bigint,
  fetchImpl: typeof fetch = fetch,
): Promise<TxlineStatValidationResponse> {
  const url = validationUrl(config.baseUrl, fixtureId, sequence);
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        cache: "no-store",
        headers: {
          accept: "application/json",
          authorization: `Bearer ${config.guestJwt}`,
          "x-api-token": config.apiToken,
        },
        signal: AbortSignal.timeout(config.timeoutMs ?? 8_000),
      });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt === 0) continue;
        throw new ApiError(
          "TXLINE_UNAVAILABLE",
          "TxLINE could not provide the configured proof.",
          {
            status: 502,
            retryable,
          },
        );
      }
      try {
        const raw: unknown = JSON.parse(
          await readBoundedResponseText(response, 200_000),
        );
        return parseTxlineValidationResponse(raw);
      } catch (error) {
        throw new ApiError(
          "PROOF_SHAPE_INVALID",
          "TxLINE returned an unexpected proof shape.",
          {
            status: 502,
            cause: error,
          },
        );
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      lastError = error;
      if (attempt === 0) continue;
    }
  }
  throw new ApiError(
    "TXLINE_UNAVAILABLE",
    "TxLINE did not respond before the timeout.",
    {
      status: 504,
      retryable: true,
      cause: lastError,
    },
  );
}
