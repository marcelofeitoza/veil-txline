import type { MarketReadModel } from "@veil/api";
import { describe, expect, it } from "vitest";

import { primaryAction } from "../lib/view-model";

const market: MarketReadModel = {
  address: "market",
  authority: "authority",
  sweepRecipient: "sweep",
  marketId: "1",
  fixtureId: "42",
  status: "open",
  mode: "historical_replay",
  fixedStakeLamports: "10000000",
  commitDeadline: "110",
  resolutionDeadline: "200",
  revealDeadline: "0",
  settlementDeadline: "0",
  revealDuration: "15",
  settlementDuration: "60",
  totalPositions: "0",
  totalLockedLamports: "0",
  revealedWinners: "0",
  payoutPerWinnerLamports: "0",
  totalPaidLamports: "0",
  totalRefundedLamports: "0",
  sweptLamports: "0",
  resolvedAt: "0",
  proofTimestampMs: "0",
  score0: null,
  score1: null,
  winningOutcome: null,
  dailyRoot: null,
  epochDay: null,
};

describe("phase-derived actions", () => {
  it("uses exact commit and resolution boundaries", () => {
    expect(primaryAction({ market, now: 109n })).toBe("commit");
    expect(primaryAction({ market, now: 110n })).toBe("resolve");
    expect(primaryAction({ market, now: 200n })).toBe("cancel");
  });

  it("offers reveal only to a locally known winning ticket", () => {
    const revealMarket = {
      ...market,
      status: "reveal" as const,
      winningOutcome: 1 as const,
      revealDeadline: "130",
    };
    const position = {
      address: "position",
      state: "committed" as const,
      commitment: "00",
      funder: "funder",
      recipient: null,
      stakeLamports: "10000000",
      outcome: null,
    };
    expect(
      primaryAction({
        market: revealMarket,
        position,
        ticketOutcome: 0,
        now: 120n,
      }),
    ).toBe("wait");
    expect(
      primaryAction({
        market: revealMarket,
        position,
        ticketOutcome: 1,
        now: 120n,
      }),
    ).toBe("reveal");
    expect(
      primaryAction({
        market: revealMarket,
        position,
        ticketOutcome: 1,
        now: 130n,
      }),
    ).toBe("finalize");
  });
});
