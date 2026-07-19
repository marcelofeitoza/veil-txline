import "server-only";

import { z } from "zod";

import { ApiError } from "./errors";
import { networkEndpointsMatch, type VeilNetwork } from "./network-profile";

const positiveInteger = z.string().regex(/^[1-9]\d*$/u);

const resolverEnvSchema = z.object({
  VEIL_NETWORK: z.enum(["surfpool", "devnet"]).default("surfpool"),
  SOLANA_RPC_URL: z.url(),
  TXLINE_BASE_URL: z.url(),
  TXLINE_GUEST_JWT: z.string().min(1),
  TXLINE_API_TOKEN: z.string().min(1),
  TXLINE_REPLAY_FIXTURE_ID: positiveInteger,
  TXLINE_REPLAY_SEQUENCE: positiveInteger,
  TXLINE_REPLAY_PROOF_TIMESTAMP_MS: positiveInteger,
  VEIL_DEMO_AUTHORITY_SECRET: z.string().min(1),
  VEIL_SESSION_HMAC_SECRET: z.string().min(32),
  VEIL_FIXED_STAKE_LAMPORTS: positiveInteger.default("10000000"),
  VEIL_DEMO_FUNDING_LAMPORTS: positiveInteger.default("30000000"),
  VEIL_DEMO_BALANCE_CAP_LAMPORTS: positiveInteger.default("100000000"),
  VEIL_DEMO_AUTHORITY_RESERVE_LAMPORTS: positiveInteger.default("100000000"),
  VEIL_DEMO_TRANSACTION_FEE_ALLOWANCE_LAMPORTS:
    positiveInteger.default("20000"),
  VEIL_COMMIT_WINDOW_SECONDS: positiveInteger.default("90"),
  VEIL_RESOLUTION_WINDOW_SECONDS: positiveInteger.default("600"),
  VEIL_REVEAL_DURATION_SECONDS: positiveInteger.default("15"),
  VEIL_SETTLEMENT_DURATION_SECONDS: positiveInteger.default("120"),
});

export interface ResolverEnv {
  readonly network: VeilNetwork;
  readonly solanaRpcUrl: string;
  readonly txlineBaseUrl: string;
  readonly txlineGuestJwt: string;
  readonly txlineApiToken: string;
  readonly fixtureId: bigint;
  readonly sequence: bigint;
  readonly proofTimestampMs: bigint;
  readonly authoritySecret: string;
  readonly sessionHmacSecret: string;
  readonly fixedStakeLamports: bigint;
  readonly fundingLamports: bigint;
  readonly balanceCapLamports: bigint;
  readonly authorityReserveLamports: bigint;
  readonly transactionFeeAllowanceLamports: bigint;
  readonly commitWindowSeconds: bigint;
  readonly resolutionWindowSeconds: bigint;
  readonly revealDurationSeconds: bigint;
  readonly settlementDurationSeconds: bigint;
}

export function getResolverEnv(
  source: NodeJS.ProcessEnv = process.env,
): ResolverEnv {
  const parsed = resolverEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new ApiError(
      "CONFIGURATION_ERROR",
      "The demo keeper is not configured for this environment.",
      { status: 503, retryable: false, cause: parsed.error },
    );
  }
  const value = parsed.data;
  const result: ResolverEnv = {
    network: value.VEIL_NETWORK,
    solanaRpcUrl: value.SOLANA_RPC_URL,
    txlineBaseUrl: value.TXLINE_BASE_URL,
    txlineGuestJwt: value.TXLINE_GUEST_JWT,
    txlineApiToken: value.TXLINE_API_TOKEN,
    fixtureId: BigInt(value.TXLINE_REPLAY_FIXTURE_ID),
    sequence: BigInt(value.TXLINE_REPLAY_SEQUENCE),
    proofTimestampMs: BigInt(value.TXLINE_REPLAY_PROOF_TIMESTAMP_MS),
    authoritySecret: value.VEIL_DEMO_AUTHORITY_SECRET,
    sessionHmacSecret: value.VEIL_SESSION_HMAC_SECRET,
    fixedStakeLamports: BigInt(value.VEIL_FIXED_STAKE_LAMPORTS),
    fundingLamports: BigInt(value.VEIL_DEMO_FUNDING_LAMPORTS),
    balanceCapLamports: BigInt(value.VEIL_DEMO_BALANCE_CAP_LAMPORTS),
    authorityReserveLamports: BigInt(
      value.VEIL_DEMO_AUTHORITY_RESERVE_LAMPORTS,
    ),
    transactionFeeAllowanceLamports: BigInt(
      value.VEIL_DEMO_TRANSACTION_FEE_ALLOWANCE_LAMPORTS,
    ),
    commitWindowSeconds: BigInt(value.VEIL_COMMIT_WINDOW_SECONDS),
    resolutionWindowSeconds: BigInt(value.VEIL_RESOLUTION_WINDOW_SECONDS),
    revealDurationSeconds: BigInt(value.VEIL_REVEAL_DURATION_SECONDS),
    settlementDurationSeconds: BigInt(value.VEIL_SETTLEMENT_DURATION_SECONDS),
  };
  if (
    result.fixedStakeLamports <= 0n ||
    result.fundingLamports < result.fixedStakeLamports ||
    result.fundingLamports > result.balanceCapLamports ||
    result.balanceCapLamports <= 0n ||
    result.authorityReserveLamports <= 0n ||
    result.transactionFeeAllowanceLamports <= 0n ||
    result.fixtureId <= 0n ||
    result.sequence <= 0n ||
    result.proofTimestampMs <= 0n ||
    result.commitWindowSeconds <= 0n ||
    result.resolutionWindowSeconds <= result.commitWindowSeconds ||
    result.revealDurationSeconds < 15n ||
    result.settlementDurationSeconds < 60n
  ) {
    throw new ApiError(
      "CONFIGURATION_ERROR",
      "The configured demo windows or funding are invalid.",
      {
        status: 503,
      },
    );
  }
  if (!networkEndpointsMatch(result)) {
    throw new ApiError(
      "CONFIGURATION_ERROR",
      "The configured network endpoints do not match the selected runtime profile.",
      { status: 503 },
    );
  }
  return result;
}
