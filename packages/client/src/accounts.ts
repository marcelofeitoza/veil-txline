import { getAddressDecoder, type Address } from "@solana/kit";

import { ByteReader, bytesEqual } from "./bytes";
import {
  ACCOUNT_MAGIC,
  LAYOUT_VERSION,
  MARKET_LENGTH,
  MarketMode,
  MarketStatus,
  POSITION_LENGTH,
  PositionState,
  UNSET_OUTCOME,
  VAULT_LENGTH,
} from "./constants";

const addressDecoder = getAddressDecoder();

export interface DecodedMarket {
  readonly bump: number;
  readonly status: MarketStatus;
  readonly authority: Address;
  readonly sweepRecipient: Address;
  readonly marketId: bigint;
  readonly fixtureId: bigint;
  readonly fixedStake: bigint;
  readonly commitDeadline: bigint;
  readonly resolutionDeadline: bigint;
  readonly revealDuration: bigint;
  readonly settlementDuration: bigint;
  readonly replayProofTimestampMs: bigint;
  readonly resolvedAt: bigint;
  readonly proofTimestampMs: bigint;
  readonly revealDeadline: bigint;
  readonly settlementDeadline: bigint;
  readonly totalPositions: bigint;
  readonly totalLocked: bigint;
  readonly revealedWinners: bigint;
  readonly payoutPerWinner: bigint;
  readonly totalPaid: bigint;
  readonly totalRefunded: bigint;
  readonly sweptAmount: bigint;
  readonly score0: number;
  readonly score1: number;
  readonly winningOutcome: 0 | 1 | typeof UNSET_OUTCOME;
  readonly mode: MarketMode;
  readonly vaultBump: number;
  readonly dailyRoot: Address;
  readonly epochDay: number;
}

export interface DecodedPosition {
  readonly bump: number;
  readonly state: PositionState;
  readonly market: Address;
  readonly commitment: Uint8Array;
  readonly funder: Address;
  readonly recipient: Address;
  readonly stake: bigint;
  readonly outcome: 0 | 1 | typeof UNSET_OUTCOME;
}

function readHeader(
  reader: ByteReader,
  expectedKind: number,
  validStates: ReadonlySet<number>,
): { bump: number; state: number } {
  if (!bytesEqual(reader.bytes(4), ACCOUNT_MAGIC)) {
    throw new TypeError("invalid Veil account magic");
  }
  if (reader.u8() !== expectedKind || reader.u8() !== LAYOUT_VERSION) {
    throw new TypeError("unsupported Veil account layout");
  }
  const bump = reader.u8();
  const state = reader.u8();
  if (!validStates.has(state))
    throw new TypeError("invalid Veil account state");
  return { bump, state };
}

function readAddress(reader: ByteReader): Address {
  return addressDecoder.decode(reader.bytes(32));
}

function expectZeroes(bytes: Readonly<Uint8Array>): void {
  if (bytes.some((byte) => byte !== 0)) {
    throw new TypeError("non-zero reserved account bytes");
  }
}

export function decodeMarket(data: Readonly<Uint8Array>): DecodedMarket {
  if (data.length !== MARKET_LENGTH)
    throw new RangeError("invalid market length");
  const reader = new ByteReader(data);
  const { bump, state } = readHeader(
    reader,
    1,
    new Set(
      Object.values(MarketStatus).filter((value) => typeof value === "number"),
    ),
  );
  const authority = readAddress(reader);
  const sweepRecipient = readAddress(reader);
  const marketId = reader.u64();
  const fixtureId = reader.i64();
  const fixedStake = reader.u64();
  const commitDeadline = reader.i64();
  const resolutionDeadline = reader.i64();
  const revealDuration = reader.i64();
  const settlementDuration = reader.i64();
  const replayProofTimestampMs = reader.i64();
  const resolvedAt = reader.i64();
  const proofTimestampMs = reader.i64();
  const revealDeadline = reader.i64();
  const settlementDeadline = reader.i64();
  const totalPositions = reader.u64();
  const totalLocked = reader.u64();
  const revealedWinners = reader.u64();
  const payoutPerWinner = reader.u64();
  const totalPaid = reader.u64();
  const totalRefunded = reader.u64();
  const sweptAmount = reader.u64();
  const score0 = reader.i32();
  const score1 = reader.i32();
  const winningOutcome = reader.u8();
  if (
    winningOutcome !== 0 &&
    winningOutcome !== 1 &&
    winningOutcome !== UNSET_OUTCOME
  ) {
    throw new TypeError("invalid winning outcome");
  }
  const mode = reader.u8();
  const validMarketModes: ReadonlySet<number> = new Set([
    MarketMode.Live,
    MarketMode.HistoricalReplay,
  ]);
  if (!validMarketModes.has(mode)) {
    throw new TypeError("invalid market mode");
  }
  const vaultBump = reader.u8();
  expectZeroes(reader.bytes(1));
  const dailyRoot = readAddress(reader);
  const epochDay = reader.u16();
  expectZeroes(reader.bytes(2));
  reader.expectEof();
  return {
    bump,
    status: state as MarketStatus,
    authority,
    sweepRecipient,
    marketId,
    fixtureId,
    fixedStake,
    commitDeadline,
    resolutionDeadline,
    revealDuration,
    settlementDuration,
    replayProofTimestampMs,
    resolvedAt,
    proofTimestampMs,
    revealDeadline,
    settlementDeadline,
    totalPositions,
    totalLocked,
    revealedWinners,
    payoutPerWinner,
    totalPaid,
    totalRefunded,
    sweptAmount,
    score0,
    score1,
    winningOutcome,
    mode: mode as MarketMode,
    vaultBump,
    dailyRoot,
    epochDay,
  };
}

export function decodePosition(data: Readonly<Uint8Array>): DecodedPosition {
  if (data.length !== POSITION_LENGTH)
    throw new RangeError("invalid position length");
  const reader = new ByteReader(data);
  const { bump, state } = readHeader(
    reader,
    2,
    new Set(
      Object.values(PositionState).filter((value) => typeof value === "number"),
    ),
  );
  const market = readAddress(reader);
  const commitment = reader.bytes(32);
  const funder = readAddress(reader);
  const recipient = readAddress(reader);
  const stake = reader.u64();
  const outcome = reader.u8();
  if (outcome !== 0 && outcome !== 1 && outcome !== UNSET_OUTCOME) {
    throw new TypeError("invalid revealed outcome");
  }
  expectZeroes(reader.bytes(7));
  reader.expectEof();
  return {
    bump,
    state: state as PositionState,
    market,
    commitment,
    funder,
    recipient,
    stake,
    outcome,
  };
}

export function decodeVault(data: Readonly<Uint8Array>): {
  readonly bump: number;
} {
  if (data.length !== VAULT_LENGTH)
    throw new RangeError("invalid vault length");
  const reader = new ByteReader(data);
  const { bump } = readHeader(reader, 3, new Set([0]));
  reader.expectEof();
  return { bump };
}
