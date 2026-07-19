import { getTransferSolInstruction } from "@solana-program/system";
import { fetchEncodedAccount } from "@solana/kit";
import {
  decodeMarket,
  deriveMarketPda,
  deriveVaultPda,
  getInitializeMarketInstruction,
  MARKET_LENGTH,
  MarketMode,
  VAULT_LENGTH,
  VEIL_PROGRAM_ADDRESS,
} from "@veil/client";

import {
  parseDemoSessionRequest,
  verifyDemoSessionOwnership,
} from "./demo-ownership";
import {
  canFundDemoRecipient,
  demoMarketIdForRecipient,
  requiredDemoAuthorityBalance,
} from "./demo-session-policy";
import { getResolverEnv } from "./env";
import { ApiError } from "./errors";
import { parseAddress } from "./market";
import {
  assertSolanaNetwork,
  createSolanaRpcClient,
  sendInstructions,
  signerFromJson,
} from "./solana";
import type { DemoSessionResponse } from "./types";

function sessionResponse(input: {
  readonly market: string;
  readonly vault: string;
  readonly authority: string;
  readonly funder: string;
  readonly initializeSignature: string | null;
  readonly fundedLamports: bigint;
  readonly decoded: ReturnType<typeof decodeMarket>;
}): DemoSessionResponse {
  return {
    market: input.market,
    vault: input.vault,
    marketId: input.decoded.marketId.toString(),
    authority: input.authority,
    funder: input.funder,
    fixtureId: input.decoded.fixtureId.toString(),
    fixedStakeLamports: input.decoded.fixedStake.toString(),
    commitDeadline: input.decoded.commitDeadline.toString(),
    resolutionDeadline: input.decoded.resolutionDeadline.toString(),
    revealDuration: input.decoded.revealDuration.toString(),
    settlementDuration: input.decoded.settlementDuration.toString(),
    replayProofTimestampMs: input.decoded.replayProofTimestampMs.toString(),
    initializeSignature: input.initializeSignature,
    fundedLamports: input.fundedLamports.toString(),
  };
}

export async function createDemoSession(
  rawRequest: unknown,
  source: NodeJS.ProcessEnv = process.env,
): Promise<DemoSessionResponse> {
  const result = sessionCreationQueue.then(() =>
    createDemoSessionUnlocked(rawRequest, source),
  );
  sessionCreationQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

let sessionCreationQueue: Promise<void> = Promise.resolve();

async function createDemoSessionUnlocked(
  rawRequest: unknown,
  source: NodeJS.ProcessEnv = process.env,
): Promise<DemoSessionResponse> {
  const request = parseDemoSessionRequest(rawRequest);
  const env = getResolverEnv(source);
  const recipient = parseAddress(request.recipient);
  await verifyDemoSessionOwnership(
    recipient,
    request.requestId,
    request.ownershipSignature,
  );
  const authority = await signerFromJson(env.authoritySecret);
  // One signed browser identity can receive at most one deterministic demo
  // market. Changing the request UUID cannot create another funded market.
  const marketId = demoMarketIdForRecipient(env.sessionHmacSecret, recipient);
  const [market] = await deriveMarketPda(authority.address, marketId);
  const [vault] = await deriveVaultPda(market);
  const rpc = createSolanaRpcClient(env.solanaRpcUrl);
  await assertSolanaNetwork(env.solanaRpcUrl, env.network);

  const existing = await fetchEncodedAccount(rpc, market, {
    commitment: "confirmed",
  });
  if (existing.exists) {
    if (existing.programAddress !== VEIL_PROGRAM_ADDRESS) {
      throw new ApiError(
        "INVALID_REQUEST",
        "The deterministic demo market address is occupied.",
        {
          status: 409,
        },
      );
    }
    const decoded = decodeMarket(existing.data);
    if (
      decoded.authority !== authority.address ||
      decoded.sweepRecipient !== authority.address ||
      decoded.marketId !== marketId ||
      decoded.fixtureId !== env.fixtureId ||
      decoded.fixedStake !== env.fixedStakeLamports ||
      decoded.replayProofTimestampMs !== env.proofTimestampMs ||
      decoded.mode !== MarketMode.HistoricalReplay ||
      decoded.revealDuration !== env.revealDurationSeconds ||
      decoded.settlementDuration !== env.settlementDurationSeconds
    ) {
      throw new ApiError(
        "INVALID_REQUEST",
        "The existing demo market does not match this template.",
        {
          status: 409,
        },
      );
    }
    return sessionResponse({
      market,
      vault,
      authority: authority.address,
      funder: recipient,
      initializeSignature: null,
      fundedLamports: env.fundingLamports,
      decoded,
    });
  }

  const [authorityBalance, marketRent, vaultRent] = await Promise.all([
    rpc.getBalance(authority.address, { commitment: "confirmed" }).send(),
    rpc
      .getMinimumBalanceForRentExemption(BigInt(MARKET_LENGTH), {
        commitment: "confirmed",
      })
      .send(),
    rpc
      .getMinimumBalanceForRentExemption(BigInt(VAULT_LENGTH), {
        commitment: "confirmed",
      })
      .send(),
  ]);
  const requiredAuthorityBalance = requiredDemoAuthorityBalance({
    fundingLamports: env.fundingLamports,
    marketRentLamports: marketRent,
    vaultRentLamports: vaultRent,
    transactionFeeAllowanceLamports: env.transactionFeeAllowanceLamports,
    authorityReserveLamports: env.authorityReserveLamports,
  });
  if (authorityBalance.value < requiredAuthorityBalance) {
    throw new ApiError(
      "CONFIGURATION_ERROR",
      "The demo authority has reached its protected funding reserve.",
      { status: 503, retryable: true },
    );
  }

  const recipientBalance = await rpc
    .getBalance(recipient, { commitment: "confirmed" })
    .send();
  if (!canFundDemoRecipient(recipientBalance.value)) {
    throw new ApiError(
      "INVALID_REQUEST",
      "This demo identity already has a balance; use its existing session or create a fresh local identity.",
      { status: 409 },
    );
  }

  const now = BigInt(Math.floor(Date.now() / 1_000));
  const initialize = getInitializeMarketInstruction({
    authority: authority.address,
    market,
    vault,
    marketId,
    fixtureId: env.fixtureId,
    fixedStake: env.fixedStakeLamports,
    commitDeadline: now + env.commitWindowSeconds,
    resolutionDeadline: now + env.resolutionWindowSeconds,
    revealDuration: env.revealDurationSeconds,
    settlementDuration: env.settlementDurationSeconds,
    replayProofTimestampMs: env.proofTimestampMs,
    mode: MarketMode.HistoricalReplay,
    sweepRecipient: authority.address,
  });
  const funding = getTransferSolInstruction({
    source: authority,
    destination: recipient,
    amount: env.fundingLamports,
  });

  let initializeSignature: string;
  try {
    const sent = await sendInstructions({
      rpc,
      feePayer: authority,
      instructions: [initialize, funding],
    });
    initializeSignature = sent.signature;
  } catch (error) {
    // Concurrent retries are idempotent because initialize and funding share one atomic tx.
    const raced = await fetchEncodedAccount(rpc, market, {
      commitment: "confirmed",
    });
    if (!raced.exists || raced.programAddress !== VEIL_PROGRAM_ADDRESS)
      throw error;
    const decoded = decodeMarket(raced.data);
    if (
      decoded.authority !== authority.address ||
      decoded.sweepRecipient !== authority.address ||
      decoded.marketId !== marketId ||
      decoded.fixtureId !== env.fixtureId ||
      decoded.fixedStake !== env.fixedStakeLamports ||
      decoded.replayProofTimestampMs !== env.proofTimestampMs ||
      decoded.mode !== MarketMode.HistoricalReplay ||
      decoded.revealDuration !== env.revealDurationSeconds ||
      decoded.settlementDuration !== env.settlementDurationSeconds
    ) {
      throw error;
    }
    return sessionResponse({
      market,
      vault,
      authority: authority.address,
      funder: recipient,
      initializeSignature: null,
      fundedLamports: env.fundingLamports,
      decoded,
    });
  }

  const created = await fetchEncodedAccount(rpc, market, {
    commitment: "confirmed",
  });
  if (!created.exists || created.programAddress !== VEIL_PROGRAM_ADDRESS) {
    throw new ApiError(
      "ONCHAIN_VALIDATION_FAILED",
      "The initialized market could not be reloaded.",
      {
        status: 502,
        retryable: true,
      },
    );
  }
  return sessionResponse({
    market,
    vault,
    authority: authority.address,
    funder: recipient,
    initializeSignature,
    fundedLamports: env.fundingLamports,
    decoded: decodeMarket(created.data),
  });
}
