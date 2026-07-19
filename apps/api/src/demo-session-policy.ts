import { createHmac } from "node:crypto";

export function demoMarketIdForRecipient(
  secret: string,
  recipient: string,
): bigint {
  const digest = createHmac("sha256", secret)
    .update("VEIL_DEMO_IDENTITY_V1\0", "utf8")
    .update(recipient, "utf8")
    .digest();
  const value = digest.readBigUInt64LE(0);
  return value === 0n ? 1n : value;
}

export function requiredDemoAuthorityBalance(input: {
  readonly fundingLamports: bigint;
  readonly marketRentLamports: bigint;
  readonly vaultRentLamports: bigint;
  readonly transactionFeeAllowanceLamports: bigint;
  readonly authorityReserveLamports: bigint;
}): bigint {
  return (
    input.fundingLamports +
    input.marketRentLamports +
    input.vaultRentLamports +
    input.transactionFeeAllowanceLamports +
    input.authorityReserveLamports
  );
}

export function canFundDemoRecipient(balanceLamports: bigint): boolean {
  return balanceLamports === 0n;
}
