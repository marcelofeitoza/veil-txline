import { describe, expect, it } from "vitest";

import {
  canFundDemoRecipient,
  demoMarketIdForRecipient,
  requiredDemoAuthorityBalance,
} from "../src/demo-session-policy";

describe("demo session funding policy", () => {
  it("derives one market per recipient instead of per request UUID", () => {
    const first = demoMarketIdForRecipient("a".repeat(32), "recipient-a");
    const retry = demoMarketIdForRecipient("a".repeat(32), "recipient-a");
    const other = demoMarketIdForRecipient("a".repeat(32), "recipient-b");

    expect(retry).toBe(first);
    expect(other).not.toBe(first);
    expect(first).toBeGreaterThan(0n);
  });

  it("reserves funding, both rents, the fee allowance, and the protected floor", () => {
    expect(
      requiredDemoAuthorityBalance({
        fundingLamports: 30n,
        marketRentLamports: 3n,
        vaultRentLamports: 2n,
        transactionFeeAllowanceLamports: 1n,
        authorityReserveLamports: 100n,
      }),
    ).toBe(136n);
  });

  it("funds only a previously empty browser identity", () => {
    expect(canFundDemoRecipient(0n)).toBe(true);
    expect(canFundDemoRecipient(1n)).toBe(false);
    expect(canFundDemoRecipient(30_000_000n)).toBe(false);
  });
});
