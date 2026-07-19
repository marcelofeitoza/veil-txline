export type MarketStatusName =
  | "open"
  | "reveal"
  | "claims"
  | "refunds"
  | "closed";
export type PositionStateName =
  | "committed"
  | "revealed"
  | "claimed"
  | "refunded";

export interface MarketReadModel {
  readonly address: string;
  readonly authority: string;
  readonly sweepRecipient: string;
  readonly marketId: string;
  readonly fixtureId: string;
  readonly status: MarketStatusName;
  readonly mode: "live" | "historical_replay";
  readonly fixedStakeLamports: string;
  readonly commitDeadline: string;
  readonly resolutionDeadline: string;
  readonly revealDeadline: string;
  readonly settlementDeadline: string;
  readonly revealDuration: string;
  readonly settlementDuration: string;
  readonly totalPositions: string;
  readonly totalLockedLamports: string;
  readonly revealedWinners: string;
  readonly payoutPerWinnerLamports: string;
  readonly totalPaidLamports: string;
  readonly totalRefundedLamports: string;
  readonly sweptLamports: string;
  readonly resolvedAt: string;
  readonly proofTimestampMs: string;
  readonly score0: number | null;
  readonly score1: number | null;
  readonly winningOutcome: 0 | 1 | null;
  readonly dailyRoot: string | null;
  readonly epochDay: number | null;
}

export interface PositionReadModel {
  readonly address: string;
  readonly state: PositionStateName;
  readonly commitment: string;
  readonly funder: string;
  readonly recipient: string | null;
  readonly stakeLamports: string;
  readonly outcome: 0 | 1 | null;
}

export interface SettlementReceipt {
  readonly resolveSignature?: string;
  readonly proofBoundOnChain: {
    readonly fixtureId: string;
    readonly proofTimestampMs: string;
    readonly period: 100;
    readonly scoreKey0: 1;
    readonly scoreKey1: 2;
    readonly score0: number;
    readonly score1: number;
    readonly dailyRoot: string;
    readonly epochDay: number;
  };
  readonly apiSelectedMetadata: {
    readonly sequence: string;
    readonly action: "game_finalised";
    readonly statusId: 100;
  };
  readonly limitation: string;
}

export interface MarketResponse {
  readonly market: MarketReadModel;
  readonly position?: PositionReadModel;
  readonly receipt?: SettlementReceipt;
  readonly serverUnixSeconds: string;
  readonly fetchedAt: string;
}

export interface DemoSessionResponse {
  readonly market: string;
  readonly vault: string;
  readonly marketId: string;
  readonly authority: string;
  readonly funder: string;
  readonly fixtureId: string;
  readonly fixedStakeLamports: string;
  readonly commitDeadline: string;
  readonly resolutionDeadline: string;
  readonly revealDuration: string;
  readonly settlementDuration: string;
  readonly replayProofTimestampMs: string;
  readonly initializeSignature: string | null;
  readonly fundedLamports: string;
}
