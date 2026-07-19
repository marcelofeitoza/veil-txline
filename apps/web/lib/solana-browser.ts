import {
  appendTransactionMessageInstructions,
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

function encodedLength(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export async function sendBrowserInstructions(input: {
  readonly rpcUrl: string;
  readonly signer: KeyPairSigner;
  readonly instructions: readonly Instruction[];
}): Promise<string> {
  const rpc = createSolanaRpc(input.rpcUrl);
  const latest = await rpc
    .getLatestBlockhash({ commitment: "confirmed" })
    .send();
  const message = pipe(
    createTransactionMessage({ version: "legacy" }),
    (value) => setTransactionMessageFeePayerSigner(input.signer, value),
    (value) => setTransactionMessageLifetimeUsingBlockhash(latest.value, value),
    (value) => appendTransactionMessageInstructions(input.instructions, value),
  );
  const transaction = await signTransactionMessageWithSigners(message);
  const wire = getBase64EncodedWireTransaction(transaction);
  if (encodedLength(wire) > 1_232)
    throw new Error("Transaction exceeds Solana's packet limit.");
  const signature = await rpc
    .sendTransaction(wire, {
      encoding: "base64",
      maxRetries: 3n,
      preflightCommitment: "confirmed",
      skipPreflight: false,
    })
    .send();
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const statuses = await rpc
      .getSignatureStatuses([signature], { searchTransactionHistory: true })
      .send();
    const status = statuses.value[0];
    if (status?.err)
      throw new Error("The transaction failed on the configured network.");
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      return signature;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Confirmation timed out; inspect the transaction signature.");
}
