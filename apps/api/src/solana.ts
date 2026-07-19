import { Buffer } from "node:buffer";

import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";

import { ApiError } from "./errors";

const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const networkChecks = new Map<string, Promise<void>>();

export function createSolanaRpcClient(url: string) {
  return createSolanaRpc(url);
}

export function assertSolanaNetwork(
  url: string,
  network: "surfpool" | "devnet",
): Promise<void> {
  if (network === "surfpool") return Promise.resolve();
  const cached = networkChecks.get(url);
  if (cached !== undefined) return cached;
  const check = (async () => {
    const genesisHash = await createSolanaRpcClient(url)
      .getGenesisHash()
      .send();
    if (genesisHash !== DEVNET_GENESIS_HASH) {
      throw new ApiError(
        "CONFIGURATION_ERROR",
        "The configured RPC is not Solana devnet.",
        { status: 503 },
      );
    }
  })();
  networkChecks.set(url, check);
  void check.catch(() => {
    networkChecks.delete(url);
  });
  return check;
}

export async function signerFromJson(secret: string): Promise<KeyPairSigner> {
  let bytes: Uint8Array;
  try {
    const parsed: unknown = JSON.parse(secret);
    if (
      !Array.isArray(parsed) ||
      parsed.length !== 64 ||
      parsed.some(
        (value) =>
          !Number.isInteger(value) || Number(value) < 0 || Number(value) > 255,
      )
    ) {
      throw new Error("not a 64-byte keypair array");
    }
    bytes = Uint8Array.from(parsed as number[]);
  } catch (error) {
    throw new ApiError("CONFIGURATION_ERROR", "The keeper key is malformed.", {
      status: 503,
      cause: error,
    });
  }
  return createKeyPairSignerFromBytes(bytes, false);
}

export interface SendResult {
  readonly signature: string;
  readonly transactionBytes: number;
  readonly computeUnitsConsumed: bigint | null;
}

export async function sendInstructions(input: {
  readonly rpc: ReturnType<typeof createSolanaRpcClient>;
  readonly feePayer: KeyPairSigner;
  readonly instructions: readonly Instruction[];
}): Promise<SendResult> {
  const latest = await input.rpc
    .getLatestBlockhash({ commitment: "confirmed" })
    .send();
  const message = pipe(
    createTransactionMessage({ version: "legacy" }),
    (value) => setTransactionMessageFeePayerSigner(input.feePayer, value),
    (value) => setTransactionMessageLifetimeUsingBlockhash(latest.value, value),
    (value) => appendTransactionMessageInstructions(input.instructions, value),
  );
  const transaction = await signTransactionMessageWithSigners(message);
  const wire = getBase64EncodedWireTransaction(transaction);
  const transactionBytes = Buffer.from(wire, "base64").length;
  if (transactionBytes > 1_232) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      `The complete resolve transaction is ${String(transactionBytes)} bytes and exceeds Solana's 1232-byte limit.`,
      { status: 422 },
    );
  }
  const simulation = await input.rpc
    .simulateTransaction(wire, {
      commitment: "confirmed",
      encoding: "base64",
      sigVerify: true,
    })
    .send();
  if (simulation.value.err !== null) {
    throw new ApiError(
      "ONCHAIN_VALIDATION_FAILED",
      "The transaction simulation failed.",
      {
        status: 422,
        cause: simulation.value.err,
      },
    );
  }
  const signature = await input.rpc
    .sendTransaction(wire, {
      encoding: "base64",
      maxRetries: 3n,
      preflightCommitment: "confirmed",
      skipPreflight: false,
    })
    .send();

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const response = await input.rpc
      .getSignatureStatuses([signature], { searchTransactionHistory: true })
      .send();
    const status = response.value[0];
    if (status?.err) {
      throw new ApiError(
        "ONCHAIN_VALIDATION_FAILED",
        "The transaction failed on chain.",
        {
          status: 422,
          cause: status.err,
        },
      );
    }
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      return {
        signature,
        transactionBytes,
        computeUnitsConsumed: simulation.value.unitsConsumed ?? null,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new ApiError(
    "ONCHAIN_VALIDATION_FAILED",
    "Confirmation timed out; check the transaction in Explorer.",
    {
      status: 504,
      retryable: true,
    },
  );
}
