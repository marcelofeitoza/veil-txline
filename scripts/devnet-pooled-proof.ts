#!/usr/bin/env node

import { randomBytes } from "node:crypto";
import {
  closeSync,
  constants,
  fchmodSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  AccountRole,
  fetchEncodedAccount,
  generateKeyPairSigner,
  getAddressDecoder,
  type Address,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";
import {
  MarketMode,
  MarketStatus,
  PositionState,
  SYSTEM_PROGRAM_ADDRESS,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  UNSET_OUTCOME,
  VEIL_PROGRAM_ADDRESS,
  computeTicketCommitment,
  createNonce,
  decodeMarket,
  decodePosition,
  deriveMarketPda,
  derivePositionPda,
  deriveVaultPda,
  getClaimInstruction,
  getCommitPositionInstruction,
  getFinalizeSettlementInstruction,
  getInitializeMarketInstruction,
  getRevealWinnerInstruction,
  type Outcome,
} from "../packages/client/src/index";

import { resolveHistoricalMarket } from "../apps/api/src/resolve-market";
import {
  assertSolanaNetwork,
  createSolanaRpcClient,
  sendInstructions,
  signerFromJson,
} from "../apps/api/src/solana";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const CONFIRMATION = "--confirm-devnet-pooled-proof";
const DEFAULT_RPC_URL = "https://api.devnet.solana.com";
const DEFAULT_TXLINE_URL = "https://txline-dev.txodds.com";
const DEFAULT_AUTHORITY_PATH = join(
  REPO_ROOT,
  ".keys",
  "veil-demo-authority-keypair.json",
);
const DEFAULT_CREDENTIALS_PATH = join(
  REPO_ROOT,
  "artifacts",
  "devnet",
  "txline-credentials.env",
);
const STAKE = 10_000_000n;
const PARTICIPANT_FUNDING = 30_000_000n;
const ZERO_ADDRESS = getAddressDecoder().decode(new Uint8Array(32));

interface TransactionEvidence {
  readonly signature: string;
  readonly slot: string;
  readonly blockTime: string | null;
  readonly computeUnits: string;
}

interface TicketRuntime {
  readonly outcome: Outcome;
  readonly signer: KeyPairSigner;
  readonly nonce: Uint8Array;
  readonly commitment: Uint8Array;
  readonly position: Address;
}

function usage(): void {
  console.log(`Usage:
  pnpm devnet:pooled-proof -- ${CONFIRMATION}

Runs a fresh two-participant historical-replay market on Solana devnet. The
runner creates two ephemeral participant signers, funds them from the project
demo authority, commits opposite tickets, resolves through real TxLINE CPI,
reveals only the winner, finalizes, and claims the pooled payout.

Optional paths:
  VEIL_DEMO_AUTHORITY_KEYPAIR=.keys/veil-demo-authority-keypair.json
  VEIL_TXLINE_CREDENTIALS_FILE=artifacts/devnet/txline-credentials.env

The command writes only sanitized public evidence under artifacts/devnet/.`);
}

function requireConfirmation(args: readonly string[]): void {
  const filtered = args.filter((value) => value !== "--");
  if (filtered.length !== 1 || filtered[0] !== CONFIRMATION) {
    throw new Error(
      `Refusing to spend devnet lamports without ${CONFIRMATION}.`,
    );
  }
}

function requireOwnerOnlyProjectFile(
  configured: string | undefined,
  fallback: string,
  expectedParent: string,
  label: string,
): string {
  const parent = resolve(expectedParent);
  const path = resolve(REPO_ROOT, configured ?? fallback);
  const parentInfo = lstatSync(parent);
  if (parentInfo.isSymbolicLink() || !parentInfo.isDirectory()) {
    throw new Error(`${label} parent must be a real project directory.`);
  }
  if (realpathSync(parent) !== parent || dirname(path) !== parent) {
    throw new Error(`${label} must be directly under ${parent}.`);
  }
  const fileInfo = lstatSync(path);
  if (
    fileInfo.isSymbolicLink() ||
    !fileInfo.isFile() ||
    fileInfo.nlink !== 1 ||
    realpathSync(path) !== path
  ) {
    throw new Error(`${label} must be one regular, non-linked project file.`);
  }
  if (
    typeof process.getuid === "function" &&
    fileInfo.uid !== process.getuid()
  ) {
    throw new Error(`${label} must be owned by the current user.`);
  }
  if ((fileInfo.mode & 0o077) !== 0 || (fileInfo.mode & 0o400) === 0) {
    throw new Error(`${label} must have owner-only permissions.`);
  }
  return path;
}

function parseCredentialFile(path: string): NodeJS.ProcessEnv {
  const result: NodeJS.ProcessEnv = {};
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) continue;
    const match = /^export ([A-Z][A-Z0-9_]*)=(.*)$/u.exec(line);
    if (match === null) {
      throw new Error("The TxLINE credential file contains an invalid line.");
    }
    const key = match[1];
    const rawValue = match[2];
    if (key === undefined || rawValue === undefined) {
      throw new Error("The TxLINE credential file contains an invalid line.");
    }
    if (!rawValue.startsWith("'") || !rawValue.endsWith("'")) {
      throw new Error("TxLINE credential values must be shell-quoted.");
    }
    result[key] = rawValue.slice(1, -1).replaceAll(`'"'"'`, "'");
  }
  if (
    result.TXLINE_GUEST_JWT === undefined ||
    result.TXLINE_API_TOKEN === undefined
  ) {
    throw new Error("The TxLINE credential file is incomplete.");
  }
  return result;
}

function readAuthoritySecret(path: string): string {
  const raw = readFileSync(path, "utf8").trim();
  const parsed: unknown = JSON.parse(raw);
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 64 ||
    parsed.some(
      (value) =>
        !Number.isInteger(value) || Number(value) < 0 || Number(value) > 255,
    )
  ) {
    throw new Error("The demo authority must contain exactly 64 key bytes.");
  }
  return raw;
}

function runtimeEnvironment(authoritySecret: string): NodeJS.ProcessEnv {
  const credentialsPath = requireOwnerOnlyProjectFile(
    process.env.VEIL_TXLINE_CREDENTIALS_FILE,
    DEFAULT_CREDENTIALS_PATH,
    join(REPO_ROOT, "artifacts", "devnet"),
    "TxLINE credentials",
  );
  const credentials = parseCredentialFile(credentialsPath);
  return {
    SOLANA_RPC_URL: process.env.SOLANA_RPC_URL ?? DEFAULT_RPC_URL,
    TXLINE_BASE_URL: DEFAULT_TXLINE_URL,
    TXLINE_GUEST_JWT: credentials.TXLINE_GUEST_JWT,
    TXLINE_API_TOKEN: credentials.TXLINE_API_TOKEN,
    TXLINE_REPLAY_FIXTURE_ID: "18222446",
    TXLINE_REPLAY_SEQUENCE: "1306",
    TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "1783828222499",
    VEIL_NETWORK: "devnet",
    VEIL_DEMO_AUTHORITY_SECRET: authoritySecret,
    VEIL_SESSION_HMAC_SECRET: "unused-pooled-proof-secret-at-least-32-bytes",
    VEIL_FIXED_STAKE_LAMPORTS: STAKE.toString(),
    VEIL_DEMO_FUNDING_LAMPORTS: PARTICIPANT_FUNDING.toString(),
    VEIL_DEMO_BALANCE_CAP_LAMPORTS: "100000000",
    VEIL_DEMO_AUTHORITY_RESERVE_LAMPORTS: "100000000",
    VEIL_DEMO_TRANSACTION_FEE_ALLOWANCE_LAMPORTS: "20000",
    VEIL_COMMIT_WINDOW_SECONDS: "30",
    VEIL_RESOLUTION_WINDOW_SECONDS: "240",
    VEIL_REVEAL_DURATION_SECONDS: "15",
    VEIL_SETTLEMENT_DURATION_SECONDS: "60",
  };
}

function getSystemTransferInstruction(input: {
  readonly source: Address;
  readonly destination: Address;
  readonly amount: bigint;
}): Instruction {
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true);
  view.setBigUint64(4, input.amount, true);
  return {
    programAddress: SYSTEM_PROGRAM_ADDRESS,
    accounts: [
      { address: input.source, role: AccountRole.WRITABLE_SIGNER },
      { address: input.destination, role: AccountRole.WRITABLE },
    ],
    data,
  };
}

function uniqueMarketId(): bigint {
  const entropy = randomBytes(2).readUInt16LE(0);
  return BigInt(Date.now()) * 100_000n + BigInt(entropy);
}

async function fetchMarket(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  market: Address,
) {
  const account = await fetchEncodedAccount(rpc, market, {
    commitment: "confirmed",
  });
  if (!account.exists || account.programAddress !== VEIL_PROGRAM_ADDRESS) {
    throw new Error("The expected Veil market account is unavailable.");
  }
  return decodeMarket(account.data);
}

async function fetchPosition(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  position: Address,
) {
  const account = await fetchEncodedAccount(rpc, position, {
    commitment: "confirmed",
  });
  if (!account.exists || account.programAddress !== VEIL_PROGRAM_ADDRESS) {
    throw new Error("The expected Veil position account is unavailable.");
  }
  return decodePosition(account.data);
}

async function waitUntil(unixSeconds: bigint, phase: string): Promise<void> {
  const now = BigInt(Math.floor(Date.now() / 1_000));
  if (now >= unixSeconds) return;
  const seconds = Number(unixSeconds - now + 2n);
  console.log(`Waiting ${String(seconds)}s for ${phase}...`);
  await new Promise((resolvePromise) =>
    setTimeout(resolvePromise, seconds * 1_000),
  );
}

async function rawRpc(
  rpcUrl: string,
  method: string,
  params: readonly unknown[],
): Promise<unknown> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await fetch(rpcUrl, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel();
      await new Promise((resolvePromise) =>
        setTimeout(resolvePromise, Math.min(8_000, 500 * 2 ** attempt)),
      );
      continue;
    }
    if (!response.ok) {
      throw new Error(`${method} returned HTTP ${String(response.status)}.`);
    }
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null) {
      throw new Error(`${method} returned malformed JSON.`);
    }
    const record = payload as {
      readonly error?: unknown;
      readonly result?: unknown;
    };
    if (record.error !== undefined) {
      throw new Error(`${method} returned a JSON-RPC error.`);
    }
    return record.result;
  }
  throw new Error(`${method} remained rate-limited after backoff.`);
}

async function waitForFinalizedTransaction(
  rpcUrl: string,
  signature: string,
): Promise<{
  readonly evidence: TransactionEvidence;
  readonly logs: string[];
}> {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const value = await rawRpc(rpcUrl, "getTransaction", [
      signature,
      {
        commitment: "finalized",
        encoding: "json",
        maxSupportedTransactionVersion: 0,
      },
    ]);
    if (value !== null) {
      if (typeof value !== "object") {
        throw new Error("getTransaction returned malformed evidence.");
      }
      const transaction = value as {
        readonly slot?: unknown;
        readonly blockTime?: unknown;
        readonly meta?: {
          readonly err?: unknown;
          readonly computeUnitsConsumed?: unknown;
          readonly logMessages?: unknown;
        } | null;
      };
      const meta = transaction.meta;
      if (
        typeof transaction.slot !== "number" ||
        meta === null ||
        meta === undefined ||
        meta.err !== null ||
        (typeof meta.computeUnitsConsumed !== "number" &&
          typeof meta.computeUnitsConsumed !== "string") ||
        !Array.isArray(meta.logMessages) ||
        !meta.logMessages.every((entry) => typeof entry === "string")
      ) {
        throw new Error("The finalized transaction evidence is incomplete.");
      }
      const blockTime = transaction.blockTime;
      if (blockTime !== null && typeof blockTime !== "number") {
        throw new Error("The finalized transaction block time is malformed.");
      }
      return {
        evidence: {
          signature,
          slot: String(transaction.slot),
          blockTime: blockTime === null ? null : String(blockTime),
          computeUnits: String(meta.computeUnitsConsumed),
        },
        logs: meta.logMessages,
      };
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1_000));
  }
  throw new Error(`Transaction ${signature} did not finalize in time.`);
}

function isProgramInvokeLog(entry: string, program: Address): boolean {
  const prefix = `Program ${program} invoke [`;
  if (!entry.startsWith(prefix) || !entry.endsWith("]")) return false;
  return /^[1-9]\d*$/u.test(entry.slice(prefix.length, -1));
}

function requireResolveLogSequence(logs: readonly string[]): void {
  const txlineInvoke = logs.findIndex((entry) =>
    isProgramInvokeLog(entry, TXLINE_DEVNET_PROGRAM_ADDRESS),
  );
  const txlineSuccess = logs.findIndex(
    (entry, index) =>
      index > txlineInvoke &&
      entry === `Program ${TXLINE_DEVNET_PROGRAM_ADDRESS} success`,
  );
  const veilSuccess = logs.findIndex(
    (entry, index) =>
      index > txlineSuccess &&
      entry === `Program ${VEIL_PROGRAM_ADDRESS} success`,
  );
  if (txlineInvoke < 0 || txlineSuccess < 0 || veilSuccess < 0) {
    throw new Error(
      "The resolve logs do not contain the exact ordered TxLINE invoke/success and Veil success sequence.",
    );
  }
}

async function main(): Promise<void> {
  if (process.argv.slice(2).includes("--help")) {
    usage();
    return;
  }
  requireConfirmation(process.argv.slice(2));

  const authorityPath = requireOwnerOnlyProjectFile(
    process.env.VEIL_DEMO_AUTHORITY_KEYPAIR,
    DEFAULT_AUTHORITY_PATH,
    join(REPO_ROOT, ".keys"),
    "Demo authority keypair",
  );
  const authoritySecret = readAuthoritySecret(authorityPath);
  const source = runtimeEnvironment(authoritySecret);
  const rpcUrl = source.SOLANA_RPC_URL ?? DEFAULT_RPC_URL;
  const rpc = createSolanaRpcClient(rpcUrl);
  await assertSolanaNetwork(rpcUrl, "devnet");
  const authority = await signerFromJson(authoritySecret);
  const [participant0, participant1] = await Promise.all([
    generateKeyPairSigner(false),
    generateKeyPairSigner(false),
  ]);

  const marketId = uniqueMarketId();
  const [market] = await deriveMarketPda(authority.address, marketId);
  const [vault] = await deriveVaultPda(market);
  const now = BigInt(Math.floor(Date.now() / 1_000));
  const commitDeadline = now + 30n;
  const resolutionDeadline = now + 240n;

  console.log("Starting guarded two-participant devnet proof.");
  console.log(`  Market:       ${market}`);
  console.log(`  Participant0: ${participant0.address}`);
  console.log(`  Participant1: ${participant1.address}`);

  const initialized = await sendInstructions({
    rpc,
    feePayer: authority,
    instructions: [
      getInitializeMarketInstruction({
        authority: authority.address,
        market,
        vault,
        marketId,
        fixtureId: BigInt(source.TXLINE_REPLAY_FIXTURE_ID ?? ""),
        fixedStake: STAKE,
        commitDeadline,
        resolutionDeadline,
        revealDuration: 15n,
        settlementDuration: 60n,
        replayProofTimestampMs: BigInt(
          source.TXLINE_REPLAY_PROOF_TIMESTAMP_MS ?? "",
        ),
        mode: MarketMode.HistoricalReplay,
        sweepRecipient: authority.address,
      }),
      getSystemTransferInstruction({
        source: authority.address,
        destination: participant0.address,
        amount: PARTICIPANT_FUNDING,
      }),
      getSystemTransferInstruction({
        source: authority.address,
        destination: participant1.address,
        amount: PARTICIPANT_FUNDING,
      }),
    ],
  });
  console.log(`  Initialize:   ${initialized.signature}`);

  const ticketInputs = [
    { outcome: 0 as const, signer: participant0 },
    { outcome: 1 as const, signer: participant1 },
  ];
  const tickets: TicketRuntime[] = [];
  for (const input of ticketInputs) {
    const nonce = createNonce();
    const commitment = await computeTicketCommitment({
      market,
      outcome: input.outcome,
      fixedStake: STAKE,
      recipient: input.signer.address,
      funder: input.signer.address,
      nonce,
    });
    const [position] = await derivePositionPda(
      market,
      input.signer.address,
      commitment,
    );
    tickets.push({ ...input, nonce, commitment, position });
  }

  const commitResults = [];
  for (const ticket of tickets) {
    const committed = await sendInstructions({
      rpc,
      feePayer: ticket.signer,
      instructions: [
        getCommitPositionInstruction({
          funder: ticket.signer.address,
          market,
          vault,
          position: ticket.position,
          commitment: ticket.commitment,
        }),
      ],
    });
    commitResults.push(committed);
    console.log(
      `  Commit ${String(ticket.outcome)}:     ${committed.signature}`,
    );
  }

  let state = await fetchMarket(rpc, market);
  if (
    state.status !== MarketStatus.Open ||
    state.totalPositions !== 2n ||
    state.totalLocked !== STAKE * 2n
  ) {
    throw new Error("The shared market did not lock both participant stakes.");
  }

  await waitUntil(state.commitDeadline, "the resolution window");
  const resolved = await resolveHistoricalMarket(market, source);
  if (resolved.alreadyResolved || resolved.resolveSignature === null) {
    throw new Error("The shared market was not freshly resolved.");
  }
  console.log(`  Resolve:      ${resolved.resolveSignature}`);

  state = await fetchMarket(rpc, market);
  if (
    state.status !== MarketStatus.Reveal ||
    (state.winningOutcome !== 0 && state.winningOutcome !== 1)
  ) {
    throw new Error("The TxLINE resolution did not produce a winning outcome.");
  }
  const winner = tickets.find(
    (ticket) => ticket.outcome === state.winningOutcome,
  );
  const loser = tickets.find(
    (ticket) => ticket.outcome !== state.winningOutcome,
  );
  if (winner === undefined || loser === undefined) {
    throw new Error("The opposite tickets do not cover the resolved outcome.");
  }

  const revealed = await sendInstructions({
    rpc,
    feePayer: winner.signer,
    instructions: [
      getRevealWinnerInstruction({
        recipient: winner.signer.address,
        market,
        position: winner.position,
        outcome: winner.outcome,
        nonce: winner.nonce,
      }),
    ],
  });
  console.log(`  Reveal:       ${revealed.signature}`);

  state = await fetchMarket(rpc, market);
  await waitUntil(state.revealDeadline, "settlement finalization");
  const finalized = await sendInstructions({
    rpc,
    feePayer: authority,
    instructions: [getFinalizeSettlementInstruction(market)],
  });
  console.log(`  Finalize:     ${finalized.signature}`);

  state = await fetchMarket(rpc, market);
  if (
    state.status !== MarketStatus.Claims ||
    state.revealedWinners !== 1n ||
    state.payoutPerWinner !== STAKE * 2n
  ) {
    throw new Error(
      "The shared market did not calculate the 2x pooled payout.",
    );
  }

  const claimed = await sendInstructions({
    rpc,
    feePayer: winner.signer,
    instructions: [
      getClaimInstruction({
        recipient: winner.signer.address,
        market,
        vault,
        position: winner.position,
      }),
    ],
  });
  console.log(`  Claim:        ${claimed.signature}`);

  const [finalMarket, winnerPosition, loserPosition] = await Promise.all([
    fetchMarket(rpc, market),
    fetchPosition(rpc, winner.position),
    fetchPosition(rpc, loser.position),
  ]);
  if (
    finalMarket.status !== MarketStatus.Claims ||
    finalMarket.totalPositions !== 2n ||
    finalMarket.totalLocked !== STAKE * 2n ||
    finalMarket.revealedWinners !== 1n ||
    finalMarket.payoutPerWinner !== STAKE * 2n ||
    finalMarket.totalPaid !== STAKE * 2n ||
    winnerPosition.state !== PositionState.Claimed ||
    winnerPosition.recipient !== winner.signer.address ||
    winnerPosition.outcome !== winner.outcome ||
    loserPosition.state !== PositionState.Committed ||
    loserPosition.recipient !== ZERO_ADDRESS ||
    loserPosition.outcome !== UNSET_OUTCOME
  ) {
    throw new Error("The final pooled market or position states are invalid.");
  }

  console.log("Waiting for every public evidence transaction to finalize...");
  const signatures = {
    initializeAndFund: initialized.signature,
    commitOutcome0: commitResults[0]?.signature ?? "",
    commitOutcome1: commitResults[1]?.signature ?? "",
    resolve: resolved.resolveSignature,
    revealWinner: revealed.signature,
    finalize: finalized.signature,
    claim: claimed.signature,
  };
  const finalizedEntries: Array<
    readonly [string, Awaited<ReturnType<typeof waitForFinalizedTransaction>>]
  > = [];
  for (const [name, signature] of Object.entries(signatures)) {
    if (signature.length === 0) throw new Error(`${name} has no signature.`);
    finalizedEntries.push([
      name,
      await waitForFinalizedTransaction(rpcUrl, signature),
    ]);
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 750));
  }
  const transactionResults = Object.fromEntries(finalizedEntries);
  const resolveTransaction = transactionResults.resolve;
  if (resolveTransaction === undefined) {
    throw new Error("The resolve transaction evidence is missing.");
  }
  const resolveLogs = resolveTransaction.logs;
  requireResolveLogSequence(resolveLogs);

  const evidence = {
    schema: "veil-devnet-pooled-proof-v1",
    generatedAt: new Date().toISOString(),
    network: "solana-devnet",
    program: VEIL_PROGRAM_ADDRESS,
    txlineProgram: TXLINE_DEVNET_PROGRAM_ADDRESS,
    market,
    vault,
    fixtureId: finalMarket.fixtureId.toString(),
    proofTimestampMs: finalMarket.proofTimestampMs.toString(),
    dailyRoot: finalMarket.dailyRoot,
    epochDay: finalMarket.epochDay,
    scores: [finalMarket.score0, finalMarket.score1],
    winningOutcome: finalMarket.winningOutcome,
    stakeLamports: STAKE.toString(),
    totalPositions: finalMarket.totalPositions.toString(),
    totalLockedLamports: finalMarket.totalLocked.toString(),
    revealedWinners: finalMarket.revealedWinners.toString(),
    payoutPerWinnerLamports: finalMarket.payoutPerWinner.toString(),
    totalPaidLamports: finalMarket.totalPaid.toString(),
    participants: tickets.map((ticket) => ({
      funder: ticket.signer.address,
      position: ticket.position,
      finalState:
        ticket.position === winner.position ? "claimed" : "committed_sealed",
      publishedOutcome:
        ticket.position === winner.position ? ticket.outcome : null,
    })),
    transactions: Object.fromEntries(
      Object.entries(transactionResults).map(([name, result]) => [
        name,
        result.evidence,
      ]),
    ),
    checks: {
      oppositeTicketsCreated: true,
      onlyWinnerRevealed: true,
      loserRecipientUnsetOnChain: true,
      loserOutcomeUnsetOnChain: true,
      pooledPayoutIsTwoTimesStake: true,
      txlineInvokeObserved: true,
      txlineSuccessObserved: true,
      veilSuccessObserved: true,
    },
  };
  const artifactDirectory = join(REPO_ROOT, "artifacts", "devnet");
  mkdirSync(artifactDirectory, { recursive: true, mode: 0o700 });
  const artifactDirectoryInfo = lstatSync(artifactDirectory);
  if (
    artifactDirectoryInfo.isSymbolicLink() ||
    !artifactDirectoryInfo.isDirectory() ||
    realpathSync(artifactDirectory) !== artifactDirectory
  ) {
    throw new Error(
      "The devnet artifact parent must be a real project directory.",
    );
  }
  const artifactPath = join(artifactDirectory, `pooled-proof-${market}.json`);
  const artifactDescriptor = openSync(
    artifactPath,
    constants.O_CREAT |
      constants.O_EXCL |
      constants.O_WRONLY |
      constants.O_NOFOLLOW,
    0o600,
  );
  try {
    writeFileSync(
      artifactDescriptor,
      `${JSON.stringify(evidence, null, 2)}\n`,
      "utf8",
    );
    fchmodSync(artifactDescriptor, 0o600);
    const artifactInfo = fstatSync(artifactDescriptor);
    if (
      !artifactInfo.isFile() ||
      artifactInfo.nlink !== 1 ||
      (artifactInfo.mode & 0o777) !== 0o600
    ) {
      throw new Error(
        "The devnet evidence artifact is not one owner-only regular file.",
      );
    }
  } finally {
    closeSync(artifactDescriptor);
  }

  console.log("Two-participant pooled devnet proof passed.");
  console.log(`  Winner:       ${winner.signer.address}`);
  console.log(`  Winner pos:   ${winner.position}`);
  console.log(`  Sealed loser: ${loser.position}`);
  console.log(
    `  Payout:       ${finalMarket.payoutPerWinner.toString()} lamports`,
  );
  console.log(`  Evidence:     ${relative(REPO_ROOT, artifactPath)}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "unknown failure";
  console.error(`error: ${message}`);
  process.exitCode = 1;
});
