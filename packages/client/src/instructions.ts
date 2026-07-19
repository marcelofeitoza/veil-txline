import {
  AccountRole,
  getAddressEncoder,
  type Address,
  type Instruction,
} from "@solana/kit";

import { ByteWriter } from "./bytes";
import {
  ABI_VERSION,
  MAX_TXLINE_INPUT_LENGTH,
  MarketMode,
  Opcode,
  SYSTEM_PROGRAM_ADDRESS,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  VEIL_PROGRAM_ADDRESS,
} from "./constants";
import type { Outcome } from "./ticket";

const addressEncoder = getAddressEncoder();

function header(opcode: Opcode): ByteWriter {
  return new ByteWriter().u8(ABI_VERSION).u8(opcode);
}

function meta(address: Address, role: AccountRole) {
  return { address, role } as const;
}

function instruction(
  accounts: ReadonlyArray<ReturnType<typeof meta>>,
  data: Uint8Array,
): Instruction {
  return { programAddress: VEIL_PROGRAM_ADDRESS, accounts, data };
}

export interface InitializeMarketInput {
  readonly authority: Address;
  readonly market: Address;
  readonly vault: Address;
  readonly marketId: bigint;
  readonly fixtureId: bigint;
  readonly fixedStake: bigint;
  readonly commitDeadline: bigint;
  readonly resolutionDeadline: bigint;
  readonly revealDuration: bigint;
  readonly settlementDuration: bigint;
  readonly replayProofTimestampMs: bigint;
  readonly mode: MarketMode;
  readonly sweepRecipient: Address;
}

export function getInitializeMarketInstruction(
  input: InitializeMarketInput,
): Instruction {
  const data = header(Opcode.InitializeMarket)
    .u64(input.marketId)
    .i64(input.fixtureId)
    .u64(input.fixedStake)
    .i64(input.commitDeadline)
    .i64(input.resolutionDeadline)
    .i64(input.revealDuration)
    .i64(input.settlementDuration)
    .i64(input.replayProofTimestampMs)
    .u8(input.mode)
    .bytes(addressEncoder.encode(input.sweepRecipient))
    .finish();
  return instruction(
    [
      meta(input.authority, AccountRole.WRITABLE_SIGNER),
      meta(input.market, AccountRole.WRITABLE),
      meta(input.vault, AccountRole.WRITABLE),
      meta(SYSTEM_PROGRAM_ADDRESS, AccountRole.READONLY),
    ],
    data,
  );
}

export function getCommitPositionInstruction(input: {
  readonly funder: Address;
  readonly market: Address;
  readonly vault: Address;
  readonly position: Address;
  readonly commitment: Readonly<Uint8Array>;
}): Instruction {
  if (input.commitment.length !== 32) {
    throw new RangeError("commitment must be 32 bytes");
  }
  return instruction(
    [
      meta(input.funder, AccountRole.WRITABLE_SIGNER),
      meta(input.market, AccountRole.WRITABLE),
      meta(input.vault, AccountRole.WRITABLE),
      meta(input.position, AccountRole.WRITABLE),
      meta(SYSTEM_PROGRAM_ADDRESS, AccountRole.READONLY),
    ],
    header(Opcode.CommitPosition).bytes(input.commitment).finish(),
  );
}

export function getResolveMarketInstruction(input: {
  readonly market: Address;
  readonly dailyRoot: Address;
  readonly rootBump: number;
  readonly validationInput: Readonly<Uint8Array>;
}): Instruction {
  if (
    input.validationInput.length === 0 ||
    input.validationInput.length > MAX_TXLINE_INPUT_LENGTH
  ) {
    throw new RangeError("invalid TxLINE payload length");
  }
  return instruction(
    [
      meta(input.market, AccountRole.WRITABLE),
      meta(input.dailyRoot, AccountRole.READONLY),
      meta(TXLINE_DEVNET_PROGRAM_ADDRESS, AccountRole.READONLY),
    ],
    header(Opcode.ResolveMarket)
      .u8(input.rootBump)
      .bytes(input.validationInput)
      .finish(),
  );
}

export function getRevealWinnerInstruction(input: {
  readonly recipient: Address;
  readonly market: Address;
  readonly position: Address;
  readonly outcome: Outcome;
  readonly nonce: Readonly<Uint8Array>;
}): Instruction {
  if (input.nonce.length !== 32) throw new RangeError("nonce must be 32 bytes");
  return instruction(
    [
      meta(input.recipient, AccountRole.READONLY_SIGNER),
      meta(input.market, AccountRole.WRITABLE),
      meta(input.position, AccountRole.WRITABLE),
    ],
    header(Opcode.RevealWinner).u8(input.outcome).bytes(input.nonce).finish(),
  );
}

export function getFinalizeSettlementInstruction(market: Address): Instruction {
  return instruction(
    [meta(market, AccountRole.WRITABLE)],
    header(Opcode.FinalizeSettlement).finish(),
  );
}

export function getClaimInstruction(input: {
  readonly recipient: Address;
  readonly market: Address;
  readonly vault: Address;
  readonly position: Address;
}): Instruction {
  return instruction(
    [
      meta(input.recipient, AccountRole.WRITABLE_SIGNER),
      meta(input.market, AccountRole.WRITABLE),
      meta(input.vault, AccountRole.WRITABLE),
      meta(input.position, AccountRole.WRITABLE),
    ],
    header(Opcode.Claim).finish(),
  );
}

export function getCancelMarketInstruction(market: Address): Instruction {
  return instruction(
    [meta(market, AccountRole.WRITABLE)],
    header(Opcode.CancelMarket).finish(),
  );
}

export function getRefundInstruction(input: {
  readonly funder: Address;
  readonly market: Address;
  readonly vault: Address;
  readonly position: Address;
}): Instruction {
  return instruction(
    [
      meta(input.funder, AccountRole.WRITABLE_SIGNER),
      meta(input.market, AccountRole.WRITABLE),
      meta(input.vault, AccountRole.WRITABLE),
      meta(input.position, AccountRole.WRITABLE),
    ],
    header(Opcode.Refund).finish(),
  );
}

export function getSweepInstruction(input: {
  readonly market: Address;
  readonly vault: Address;
  readonly sweepRecipient: Address;
}): Instruction {
  return instruction(
    [
      meta(input.market, AccountRole.WRITABLE),
      meta(input.vault, AccountRole.WRITABLE),
      meta(input.sweepRecipient, AccountRole.WRITABLE),
    ],
    header(Opcode.Sweep).finish(),
  );
}
