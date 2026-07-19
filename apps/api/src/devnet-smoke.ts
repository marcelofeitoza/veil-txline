import "server-only";

import { createHash } from "node:crypto";

import {
  address,
  fetchEncodedAccount,
  getAddressDecoder,
  type Address,
} from "@solana/kit";
import {
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  VEIL_PROGRAM_ADDRESS,
} from "@veil/client";

import { getResolverEnv } from "./env";
import { resolveHistoricalMarket } from "./resolve-market";
import { assertSolanaNetwork, createSolanaRpcClient } from "./solana";

const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const UPGRADEABLE_LOADER = address(
  "BPFLoaderUpgradeab1e11111111111111111111111",
);
const PROGRAM_STATE = 2;
const PROGRAM_DATA_STATE = 3;
const PROGRAM_DATA_METADATA_LENGTH = 45;

interface ProgramEvidence {
  readonly address: string;
  readonly owner: string;
  readonly programDataAddress: string;
  readonly deploymentOrUpgradeSlot: string;
  readonly binarySha256: string;
}

export interface DevnetSmokeEvidence {
  readonly schema: "veil-real-txline-smoke-v1";
  readonly generatedAt: string;
  readonly network: {
    readonly name: "solana-devnet";
    readonly genesisHash: string;
  };
  readonly programs: {
    readonly veil: ProgramEvidence;
    readonly txline: ProgramEvidence;
  };
  readonly market: {
    readonly address: string;
    readonly fixtureId: string;
    readonly proofTimestampMs: string;
    readonly dailyRoot: string;
    readonly epochDay: number;
    readonly score0: number;
    readonly score1: number;
    readonly winningOutcome: 0 | 1;
  };
  readonly apiSelection: {
    readonly sequence: string;
    readonly action: "game_finalised";
    readonly statusId: 100;
    readonly proofBound: false;
  };
  readonly transaction: {
    readonly signature: string;
    readonly slot: string;
    readonly blockTime: string | null;
    readonly bytes: number;
    readonly simulatedComputeUnits: string;
    readonly confirmedComputeUnits: string;
    readonly txlineInvokeObserved: true;
    readonly txlineSuccessObserved: true;
    readonly veilSuccessObserved: true;
  };
}

function dataView(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

async function inspectUpgradeableProgram(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  programAddress: Address,
): Promise<ProgramEvidence> {
  const program = await fetchEncodedAccount(rpc, programAddress, {
    commitment: "confirmed",
  });
  if (
    !program.exists ||
    !program.executable ||
    program.programAddress !== UPGRADEABLE_LOADER ||
    program.data.length !== 36 ||
    dataView(program.data).getUint32(0, true) !== PROGRAM_STATE
  ) {
    throw new Error(
      `Program ${programAddress} is not an executable upgradeable-loader program.`,
    );
  }

  const programDataAddress = getAddressDecoder().decode(
    program.data.subarray(4, 36),
  );
  const programData = await fetchEncodedAccount(rpc, programDataAddress, {
    commitment: "confirmed",
  });
  if (
    !programData.exists ||
    programData.executable ||
    programData.programAddress !== UPGRADEABLE_LOADER ||
    programData.data.length <= PROGRAM_DATA_METADATA_LENGTH ||
    dataView(programData.data).getUint32(0, true) !== PROGRAM_DATA_STATE
  ) {
    throw new Error(
      `ProgramData for ${programAddress} is unavailable or malformed.`,
    );
  }

  const slot = dataView(programData.data).getBigUint64(4, true);
  const binarySha256 = createHash("sha256")
    .update(programData.data.subarray(PROGRAM_DATA_METADATA_LENGTH))
    .digest("hex");
  return {
    address: programAddress,
    owner: program.programAddress,
    programDataAddress,
    deploymentOrUpgradeSlot: slot.toString(),
    binarySha256,
  };
}

interface ConfirmedTransaction {
  readonly slot: string;
  readonly blockTime: string | null;
  readonly computeUnitsConsumed: string;
  readonly logs: readonly string[];
}

async function rawRpc(
  rpcUrl: string,
  method: string,
  params: readonly unknown[],
): Promise<unknown> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok)
    throw new Error(`${method} returned HTTP ${String(response.status)}.`);
  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    throw new Error(`${method} returned a malformed JSON-RPC response.`);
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

function parseConfirmedTransaction(
  value: unknown,
): ConfirmedTransaction | null {
  if (value === null) return null;
  if (typeof value !== "object") {
    throw new Error("getTransaction returned a malformed result.");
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
  if (meta === undefined || meta === null || meta.err !== null) {
    throw new Error("The confirmed resolve transaction contains an error.");
  }
  const slot = transaction.slot;
  const logs = meta.logMessages;
  const computeUnits = meta.computeUnitsConsumed;
  if (
    typeof slot !== "number" ||
    !Number.isSafeInteger(slot) ||
    slot < 0 ||
    !Array.isArray(logs) ||
    !logs.every((entry) => typeof entry === "string") ||
    (typeof computeUnits !== "number" && typeof computeUnits !== "string") ||
    (typeof computeUnits === "number" &&
      (!Number.isSafeInteger(computeUnits) || computeUnits <= 0)) ||
    (typeof computeUnits === "string" && !/^[1-9][0-9]*$/u.test(computeUnits))
  ) {
    throw new Error(
      "The confirmed transaction is missing release evidence fields.",
    );
  }
  const parsedComputeUnits = BigInt(computeUnits);
  if (parsedComputeUnits <= 0n || parsedComputeUnits > 1_400_000n) {
    throw new Error(
      "Confirmed TxLINE CPI compute usage is outside the release bound.",
    );
  }
  const blockTime = transaction.blockTime;
  if (
    blockTime !== null &&
    (typeof blockTime !== "number" || !Number.isSafeInteger(blockTime))
  ) {
    throw new Error("The confirmed transaction has a malformed block time.");
  }
  return {
    slot: String(slot),
    blockTime: blockTime === null ? null : String(blockTime),
    computeUnitsConsumed: parsedComputeUnits.toString(),
    logs,
  };
}

async function fetchConfirmedTransaction(
  rpcUrl: string,
  signature: string,
): Promise<ConfirmedTransaction> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const value = await rawRpc(rpcUrl, "getTransaction", [
      signature,
      {
        commitment: "confirmed",
        encoding: "json",
        maxSupportedTransactionVersion: 0,
      },
    ]);
    const parsed = parseConfirmedTransaction(value);
    if (parsed !== null) return parsed;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    "The confirmed resolve transaction was not available for evidence capture.",
  );
}

function requireLog(logs: readonly string[], expected: string): true {
  if (!logs.some((entry) => entry.includes(expected))) {
    throw new Error(`Confirmed transaction logs do not contain: ${expected}`);
  }
  return true;
}

export async function runDevnetSmoke(
  market: string,
  source: NodeJS.ProcessEnv = process.env,
): Promise<DevnetSmokeEvidence> {
  const env = getResolverEnv(source);
  if (env.network !== "devnet") {
    throw new Error("The real TxLINE smoke test requires VEIL_NETWORK=devnet.");
  }
  const rpc = createSolanaRpcClient(env.solanaRpcUrl);
  await assertSolanaNetwork(env.solanaRpcUrl, "devnet");
  const marketAddress = address(market);

  const [veilProgram, txlineProgram] = await Promise.all([
    inspectUpgradeableProgram(rpc, VEIL_PROGRAM_ADDRESS),
    inspectUpgradeableProgram(rpc, TXLINE_DEVNET_PROGRAM_ADDRESS),
  ]);

  const resolved = await resolveHistoricalMarket(marketAddress, source);
  if (
    resolved.alreadyResolved ||
    resolved.resolveSignature === null ||
    resolved.transactionBytes === null ||
    resolved.computeUnitsConsumed === null
  ) {
    throw new Error(
      "The smoke command requires a fresh unresolved market and a newly confirmed real CPI.",
    );
  }
  if (
    resolved.transactionBytes > 1_232 ||
    BigInt(resolved.computeUnitsConsumed) > 1_400_000n
  ) {
    throw new Error(
      "The simulated resolve transaction exceeds a release bound.",
    );
  }
  const receipt = resolved.result.receipt;
  const marketState = resolved.result.market;
  if (
    receipt === undefined ||
    marketState.dailyRoot === null ||
    marketState.epochDay === null ||
    marketState.score0 === null ||
    marketState.score1 === null ||
    marketState.winningOutcome === null
  ) {
    throw new Error(
      "The resolved Market account is missing proof receipt fields.",
    );
  }

  const transaction = await fetchConfirmedTransaction(
    env.solanaRpcUrl,
    resolved.resolveSignature,
  );
  const txlineInvokeObserved = requireLog(
    transaction.logs,
    `Program ${TXLINE_DEVNET_PROGRAM_ADDRESS} invoke`,
  );
  const txlineSuccessObserved = requireLog(
    transaction.logs,
    `Program ${TXLINE_DEVNET_PROGRAM_ADDRESS} success`,
  );
  const veilSuccessObserved = requireLog(
    transaction.logs,
    `Program ${VEIL_PROGRAM_ADDRESS} success`,
  );

  return {
    schema: "veil-real-txline-smoke-v1",
    generatedAt: new Date().toISOString(),
    network: { name: "solana-devnet", genesisHash: DEVNET_GENESIS_HASH },
    programs: { veil: veilProgram, txline: txlineProgram },
    market: {
      address: marketState.address,
      fixtureId: receipt.proofBoundOnChain.fixtureId,
      proofTimestampMs: receipt.proofBoundOnChain.proofTimestampMs,
      dailyRoot: receipt.proofBoundOnChain.dailyRoot,
      epochDay: receipt.proofBoundOnChain.epochDay,
      score0: receipt.proofBoundOnChain.score0,
      score1: receipt.proofBoundOnChain.score1,
      winningOutcome: marketState.winningOutcome,
    },
    apiSelection: {
      sequence: receipt.apiSelectedMetadata.sequence,
      action: "game_finalised",
      statusId: 100,
      proofBound: false,
    },
    transaction: {
      signature: resolved.resolveSignature,
      slot: transaction.slot,
      blockTime: transaction.blockTime,
      bytes: resolved.transactionBytes,
      simulatedComputeUnits: resolved.computeUnitsConsumed,
      confirmedComputeUnits: transaction.computeUnitsConsumed,
      txlineInvokeObserved,
      txlineSuccessObserved,
      veilSuccessObserved,
    },
  };
}
