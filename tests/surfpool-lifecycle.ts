import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  fetchEncodedAccount,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";
import { Surfnet } from "@solana/surfpool";

import syntheticVector from "./vectors/txline-v2-synthetic.json" with { type: "json" };

import {
  MarketMode,
  MarketStatus,
  PositionState,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  VEIL_PROGRAM_ADDRESS,
  computeTicketCommitment,
  decodeMarket,
  decodePosition,
  deriveMarketPda,
  derivePositionPda,
  deriveTxlineRootPda,
  deriveVaultPda,
  encodeTxlineStatValidationInput,
  getClaimInstruction,
  getCommitPositionInstruction,
  getFinalizeSettlementInstruction,
  getInitializeMarketInstruction,
  getResolveMarketInstruction,
  getRevealWinnerInstruction,
  type TxlineProofNode,
  type TxlineStatValidationResponse,
} from "../packages/client/src/index";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const VEIL_SO = join(REPO_ROOT, "target", "deploy", "veil_market.so");
const TXLINE_STUB_SO = join(
  REPO_ROOT,
  "target",
  "deploy",
  "txline_test_stub.so",
);
const START_SECONDS = 1_800_000_000n;
const PROOF_TIMESTAMP_MS = BigInt(syntheticVector.input.timestampMs);
const FIXTURE_ID = BigInt(syntheticVector.input.fixtureId);
const MARKET_ID = 9_001n;
const STAKE = 50_000_000n;

function sequentialBytes(specification: {
  readonly sequentialBytesFromHex: string;
}): number[] {
  const start = Number.parseInt(specification.sequentialBytesFromHex, 16);
  return Array.from({ length: 32 }, (_, index) => (start + index) & 0xff);
}

function proofNode(value: {
  readonly sequentialBytesFromHex: string;
  readonly isRightSibling: boolean;
}): TxlineProofNode {
  return {
    hash: sequentialBytes(value),
    isRightSibling: value.isRightSibling,
  };
}

function goldenResponse(): TxlineStatValidationResponse {
  const input = syntheticVector.input;
  return {
    summary: {
      fixtureId: FIXTURE_ID,
      updateStats: {
        updateCount: input.updateCount,
        minTimestamp: PROOF_TIMESTAMP_MS,
        maxTimestamp: BigInt(input.maxTimestampMs),
      },
      eventStatsSubTreeRoot: sequentialBytes(input.eventStatsSubTreeRoot),
    },
    subTreeProof: input.subTreeProof.map(proofNode),
    mainTreeProof: input.mainTreeProof.map(proofNode),
    eventStatRoot: sequentialBytes(input.eventStatRoot),
    statsToProve: input.stats.map(({ key, value, period }) => ({
      key,
      value,
      period,
    })),
    statProofs: input.stats.map((stat) => stat.proof.map(proofNode)),
  };
}

async function sendInstructions(
  rpc: ReturnType<typeof createSolanaRpc>,
  signer: KeyPairSigner,
  instructions: readonly Instruction[],
): Promise<string> {
  const latest = await rpc
    .getLatestBlockhash({ commitment: "confirmed" })
    .send();
  const message = pipe(
    createTransactionMessage({ version: "legacy" }),
    (value) => setTransactionMessageFeePayerSigner(signer, value),
    (value) => setTransactionMessageLifetimeUsingBlockhash(latest.value, value),
    (value) => appendTransactionMessageInstructions(instructions, value),
  );
  const signed = await signTransactionMessageWithSigners(message);
  const wire = getBase64EncodedWireTransaction(signed);
  const signature = await rpc
    .sendTransaction(wire, {
      encoding: "base64",
      maxRetries: 3n,
      preflightCommitment: "confirmed",
      skipPreflight: false,
    })
    .send();

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await rpc
      .getSignatureStatuses([signature], { searchTransactionHistory: true })
      .send();
    const status = response.value[0];
    if (status?.err)
      throw new Error(
        `transaction ${signature} failed: ${JSON.stringify(status.err)}`,
      );
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      return signature;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`transaction ${signature} did not confirm`);
}

async function readMarket(
  rpc: ReturnType<typeof createSolanaRpc>,
  market: Parameters<typeof fetchEncodedAccount>[1],
) {
  const account = await fetchEncodedAccount(rpc, market, {
    commitment: "confirmed",
  });
  assert.equal(account.exists, true, "market account must exist");
  if (!account.exists) throw new Error("market account is absent");
  assert.equal(account.programAddress, VEIL_PROGRAM_ADDRESS);
  return decodeMarket(account.data);
}

async function main() {
  const surfnet = Surfnet.startWithConfig({
    offline: true,
    blockProductionMode: "manual",
  });

  try {
    assert.equal(
      surfnet.deploy({ programId: VEIL_PROGRAM_ADDRESS, soPath: VEIL_SO }),
      VEIL_PROGRAM_ADDRESS,
    );
    assert.equal(
      surfnet.deploy({
        programId: TXLINE_DEVNET_PROGRAM_ADDRESS,
        soPath: TXLINE_STUB_SO,
      }),
      TXLINE_DEVNET_PROGRAM_ADDRESS,
    );

    const [dailyRoot, rootBump] = await deriveTxlineRootPda(
      syntheticVector.expected.epochDay,
    );
    assert.equal(dailyRoot, syntheticVector.expected.dailyRoot);
    assert.equal(rootBump, syntheticVector.expected.rootBump);
    surfnet.setAccount(
      dailyRoot,
      1_000_000,
      Uint8Array.of(1),
      TXLINE_DEVNET_PROGRAM_ADDRESS,
    );
    surfnet.timeTravelToTimestamp(Number(START_SECONDS * 1_000n));

    const signer = await createKeyPairSignerFromBytes(
      surfnet.payerSecretKey,
      false,
    );
    assert.equal(signer.address, surfnet.payer);
    const rpc = createSolanaRpc(surfnet.rpcUrl);
    const [market] = await deriveMarketPda(signer.address, MARKET_ID);
    const [vault] = await deriveVaultPda(market);

    await sendInstructions(rpc, signer, [
      getInitializeMarketInstruction({
        authority: signer.address,
        market,
        vault,
        marketId: MARKET_ID,
        fixtureId: FIXTURE_ID,
        fixedStake: STAKE,
        commitDeadline: START_SECONDS + 10n,
        resolutionDeadline: START_SECONDS + 1_000n,
        revealDuration: 15n,
        settlementDuration: 60n,
        replayProofTimestampMs: PROOF_TIMESTAMP_MS,
        mode: MarketMode.HistoricalReplay,
        sweepRecipient: signer.address,
      }),
    ]);

    const nonce = new Uint8Array(32).fill(0x2a);
    const ticket = {
      market,
      outcome: 1 as const,
      fixedStake: STAKE,
      recipient: signer.address,
      funder: signer.address,
      nonce,
    };
    const commitment = await computeTicketCommitment(ticket);
    const [position] = await derivePositionPda(
      market,
      signer.address,
      commitment,
    );
    await sendInstructions(rpc, signer, [
      getCommitPositionInstruction({
        funder: signer.address,
        market,
        vault,
        position,
        commitment,
      }),
    ]);

    let state = await readMarket(rpc, market);
    assert.equal(state.status, MarketStatus.Open);
    assert.equal(state.totalLocked, STAKE);
    assert.equal(state.settlementDeadline, 0n);

    surfnet.timeTravelToTimestamp(Number((START_SECONDS + 10n) * 1_000n));
    const validationInput = encodeTxlineStatValidationInput(goldenResponse());
    assert.equal(
      validationInput.length,
      syntheticVector.expected.validationInputLength,
    );
    await sendInstructions(rpc, signer, [
      getResolveMarketInstruction({
        market,
        dailyRoot,
        rootBump,
        validationInput,
      }),
    ]);

    state = await readMarket(rpc, market);
    assert.equal(state.status, MarketStatus.Reveal);
    assert.equal(state.score0, 2);
    assert.equal(state.score1, 1);
    assert.equal(state.winningOutcome, 1);
    assert.equal(state.settlementDeadline, 0n);

    await sendInstructions(rpc, signer, [
      getRevealWinnerInstruction({
        recipient: signer.address,
        market,
        position,
        outcome: ticket.outcome,
        nonce,
      }),
    ]);

    const revealedAccount = await fetchEncodedAccount(rpc, position, {
      commitment: "confirmed",
    });
    assert.equal(revealedAccount.exists, true);
    if (!revealedAccount.exists) throw new Error("position account is absent");
    assert.equal(
      decodePosition(revealedAccount.data).state,
      PositionState.Revealed,
    );

    state = await readMarket(rpc, market);
    surfnet.timeTravelToTimestamp(Number(state.revealDeadline * 1_000n));
    await sendInstructions(rpc, signer, [
      getFinalizeSettlementInstruction(market),
    ]);

    state = await readMarket(rpc, market);
    assert.equal(state.status, MarketStatus.Claims);
    assert.equal(state.payoutPerWinner, STAKE);
    assert.ok(state.settlementDeadline >= state.revealDeadline + 60n);

    await sendInstructions(rpc, signer, [
      getClaimInstruction({
        recipient: signer.address,
        market,
        vault,
        position,
      }),
    ]);

    state = await readMarket(rpc, market);
    assert.equal(state.status, MarketStatus.Claims);
    assert.equal(state.totalPaid, STAKE);
    const claimedAccount = await fetchEncodedAccount(rpc, position, {
      commitment: "confirmed",
    });
    assert.equal(claimedAccount.exists, true);
    if (!claimedAccount.exists) throw new Error("position account is absent");
    assert.equal(
      decodePosition(claimedAccount.data).state,
      PositionState.Claimed,
    );

    console.log(
      "Surfpool lifecycle passed: initialize → commit → TxLINE CPI → reveal → finalize → claim",
    );
  } finally {
    surfnet.stop();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
