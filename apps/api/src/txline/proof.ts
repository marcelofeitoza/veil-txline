import {
  deriveTxlineRootPda,
  encodeTxlineStatValidationInput,
  epochDayFromTimestampMs,
  type TxlineStatValidationResponse,
} from "@veil/client";
import type { Address } from "@solana/kit";

import { ApiError } from "../errors";

export interface PreparedResolutionProof {
  readonly validationInput: Uint8Array;
  readonly dailyRoot: Address;
  readonly rootBump: number;
  readonly epochDay: number;
  readonly score0: number;
  readonly score1: number;
  readonly proofTimestampMs: bigint;
}

export async function prepareResolutionProof(
  response: TxlineStatValidationResponse,
  expected: { readonly fixtureId: bigint; readonly proofTimestampMs: bigint },
): Promise<PreparedResolutionProof> {
  const fixtureId = BigInt(response.summary.fixtureId);
  const proofTimestampMs = BigInt(response.summary.updateStats.minTimestamp);
  if (
    fixtureId !== expected.fixtureId ||
    proofTimestampMs !== expected.proofTimestampMs
  ) {
    throw new ApiError(
      "PROOF_NOT_FINAL",
      "The selected proof does not match the configured replay fixture and timestamp.",
      { status: 409 },
    );
  }
  let validationInput: Uint8Array;
  try {
    validationInput = encodeTxlineStatValidationInput(response);
  } catch (error) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      "The final-score proof cannot be encoded safely.",
      {
        status: 422,
        cause: error,
      },
    );
  }
  const epochDay = epochDayFromTimestampMs(proofTimestampMs);
  const [dailyRoot, rootBump] = await deriveTxlineRootPda(epochDay);
  const score0 = response.statsToProve[0]?.value;
  const score1 = response.statsToProve[1]?.value;
  if (score0 === undefined || score1 === undefined) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      "The proof has no final score pair.",
      { status: 422 },
    );
  }
  return {
    validationInput,
    dailyRoot,
    rootBump,
    epochDay,
    score0,
    score1,
    proofTimestampMs,
  };
}
