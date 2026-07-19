import { encodeDemoSessionOwnershipProof, hexToBytes } from "@veil/client";
import { getAddressEncoder, type Address } from "@solana/kit";
import { z } from "zod";

import { ApiError } from "./errors";

const requestSchema = z
  .object({
    recipient: z.string().min(32).max(64),
    requestId: z.uuid(),
    ownershipSignature: z.string().regex(/^[0-9a-f]{128}$/u),
  })
  .strict();

export type DemoSessionRequest = z.infer<typeof requestSchema>;

export function parseDemoSessionRequest(value: unknown): DemoSessionRequest {
  const parsed = requestSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(
      "INVALID_REQUEST",
      "Expected a recipient address, UUID requestId, and ownership signature.",
      {
        status: 400,
        cause: parsed.error,
      },
    );
  }
  return parsed.data;
}

export async function verifyDemoSessionOwnership(
  recipient: Address,
  requestId: string,
  ownershipSignature: string,
): Promise<void> {
  try {
    const publicKey = await crypto.subtle.importKey(
      "raw",
      getAddressEncoder().encode(recipient),
      "Ed25519",
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "Ed25519",
      publicKey,
      hexToBytes(ownershipSignature, 64).slice().buffer,
      encodeDemoSessionOwnershipProof(recipient, requestId).slice().buffer,
    );
    if (valid) return;
  } catch {
    // The same public error covers malformed keys, signatures, and mismatches.
  }
  throw new ApiError(
    "INVALID_REQUEST",
    "The demo identity ownership signature is invalid.",
    { status: 403 },
  );
}
