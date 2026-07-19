import { Buffer } from "node:buffer";

import type { TxlineStatValidationResponse } from "@veil/client";
import { z } from "zod";

function decodeHash(value: string | number[]): number[] {
  if (Array.isArray(value)) return value;
  const bytes = value.startsWith("0x")
    ? Buffer.from(value.slice(2), "hex")
    : Buffer.from(value, "base64");
  if (bytes.length !== 32) throw new Error("hash is not 32 bytes");
  return [...bytes];
}

const bytes32 = z
  .union([
    z.array(z.number().int().min(0).max(255)).length(32),
    z.string().min(1).max(128),
  ])
  .transform((value, context) => {
    try {
      const decoded = decodeHash(value);
      if (decoded.length !== 32) throw new Error("hash is not 32 bytes");
      return decoded;
    } catch {
      context.addIssue({ code: "custom", message: "expected a 32-byte hash" });
      return z.NEVER;
    }
  });

const integerLike = z.union([z.number().int(), z.string().regex(/^-?\d+$/u)]);
const proofNode = z.object({
  hash: bytes32,
  isRightSibling: z.boolean(),
});

export const txlineValidationSchema = z.object({
  summary: z.object({
    fixtureId: integerLike,
    updateStats: z.object({
      updateCount: z.number().int(),
      minTimestamp: integerLike,
      maxTimestamp: integerLike,
    }),
    eventStatsSubTreeRoot: bytes32,
  }),
  subTreeProof: z.array(proofNode).max(24),
  mainTreeProof: z.array(proofNode).max(24),
  eventStatRoot: bytes32,
  statsToProve: z.array(
    z.object({
      key: z.number().int(),
      value: z.number().int(),
      period: z.number().int(),
    }),
  ),
  statProofs: z.array(z.array(proofNode).max(24)),
});

export function parseTxlineValidationResponse(
  value: unknown,
): TxlineStatValidationResponse {
  return txlineValidationSchema.parse(value) as TxlineStatValidationResponse;
}
