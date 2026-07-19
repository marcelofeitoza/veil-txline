import { address } from "@solana/kit";

export const ABI_VERSION = 1;
export const LAYOUT_VERSION = 1;
export const ACCOUNT_MAGIC = new Uint8Array([0x56, 0x45, 0x49, 0x4c]);
export const TICKET_DOMAIN = new TextEncoder().encode("VEIL_TICKET_V1\0\0");

export const VEIL_PROGRAM_ADDRESS = address(
  "2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ",
);
export const TXLINE_DEVNET_PROGRAM_ADDRESS = address(
  "6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J",
);
export const SYSTEM_PROGRAM_ADDRESS = address(
  "11111111111111111111111111111111",
);

export const MARKET_LENGTH = 272;
export const POSITION_LENGTH = 152;
export const VAULT_LENGTH = 8;
// 144 fixed bytes + 23 total proof nodes * 33 bytes. This is the largest
// payload that fits a 1232-byte legacy resolve transaction with the CU limit ix.
export const MAX_TXLINE_INPUT_LENGTH = 903;
export const MILLISECONDS_PER_DAY = 86_400_000n;
export const UNSET_OUTCOME = 255;

export const MARKET_SEED = new TextEncoder().encode("market");
export const VAULT_SEED = new TextEncoder().encode("vault");
export const POSITION_SEED = new TextEncoder().encode("position");
export const TXLINE_ROOT_SEED = new TextEncoder().encode("daily_scores_roots");

export enum Opcode {
  InitializeMarket = 0,
  CommitPosition = 1,
  ResolveMarket = 2,
  RevealWinner = 3,
  FinalizeSettlement = 4,
  Claim = 5,
  CancelMarket = 6,
  Refund = 7,
  Sweep = 8,
}

export enum MarketMode {
  Live = 0,
  HistoricalReplay = 1,
}

export enum MarketStatus {
  Open = 0,
  Reveal = 1,
  Claims = 2,
  Refunds = 3,
  Closed = 4,
}

export enum PositionState {
  Committed = 0,
  Revealed = 1,
  Claimed = 2,
  Refunded = 3,
}
