import type { Address } from "@solana/kit";

const DEMO_SESSION_PROOF_DOMAIN = "VEIL_DEMO_SESSION_V1\0";

export function encodeDemoSessionOwnershipProof(
  recipient: Address,
  requestId: string,
): Uint8Array {
  return new TextEncoder().encode(
    `${DEMO_SESSION_PROOF_DOMAIN}${recipient}\0${requestId}`,
  );
}
