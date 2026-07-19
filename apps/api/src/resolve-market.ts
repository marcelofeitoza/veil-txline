import { getSetComputeUnitLimitInstruction } from "@solana-program/compute-budget";
import { fetchEncodedAccount } from "@solana/kit";
import {
  getResolveMarketInstruction,
  MarketMode,
  MarketStatus,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
} from "@veil/client";

import { getResolverEnv } from "./env";
import { ApiError } from "./errors";
import {
  fetchDecodedMarket,
  getMarketResponse,
  parseAddress,
  requireTxlineOwnedRoot,
} from "./market";
import {
  assertSolanaNetwork,
  createSolanaRpcClient,
  sendInstructions,
  signerFromJson,
} from "./solana";
import type { MarketResponse } from "./types";
import { fetchTxlineFinalScoreProof } from "./txline/client";
import { prepareResolutionProof } from "./txline/proof";

export interface ResolveMarketResult {
  readonly alreadyResolved: boolean;
  readonly resolveSignature: string | null;
  readonly transactionBytes: number | null;
  readonly computeUnitsConsumed: string | null;
  readonly result: MarketResponse;
}

export async function resolveHistoricalMarket(
  marketValue: string,
  source: NodeJS.ProcessEnv = process.env,
): Promise<ResolveMarketResult> {
  const env = getResolverEnv(source);
  const rpc = createSolanaRpcClient(env.solanaRpcUrl);
  await assertSolanaNetwork(env.solanaRpcUrl, env.network);
  const marketAddress = parseAddress(marketValue);
  const market = await fetchDecodedMarket(rpc, marketAddress);
  if (market.status !== MarketStatus.Open) {
    return {
      alreadyResolved: true,
      resolveSignature: null,
      transactionBytes: null,
      computeUnitsConsumed: null,
      result: await getMarketResponse({
        rpcUrl: env.solanaRpcUrl,
        market: marketAddress,
        sequence: env.sequence,
      }),
    };
  }

  const keeper = await signerFromJson(env.authoritySecret);
  if (
    market.authority !== keeper.address ||
    market.mode !== MarketMode.HistoricalReplay ||
    market.fixtureId !== env.fixtureId ||
    market.fixedStake !== env.fixedStakeLamports ||
    market.replayProofTimestampMs !== env.proofTimestampMs ||
    market.sweepRecipient !== keeper.address
  ) {
    throw new ApiError(
      "MARKET_NOT_RESOLVABLE",
      "This is not an allowlisted Veil replay market.",
      {
        status: 403,
      },
    );
  }
  const now = BigInt(Math.floor(Date.now() / 1_000));
  if (now < market.commitDeadline || now >= market.resolutionDeadline) {
    throw new ApiError(
      "MARKET_NOT_RESOLVABLE",
      "The market is outside its on-chain resolution window.",
      {
        status: 409,
        retryable: now < market.commitDeadline,
      },
    );
  }

  const proofResponse = await fetchTxlineFinalScoreProof(
    {
      baseUrl: env.txlineBaseUrl,
      guestJwt: env.txlineGuestJwt,
      apiToken: env.txlineApiToken,
    },
    env.fixtureId,
    env.sequence,
  );
  const proof = await prepareResolutionProof(proofResponse, {
    fixtureId: env.fixtureId,
    proofTimestampMs: env.proofTimestampMs,
  });
  const dailyRoot = await fetchEncodedAccount(rpc, proof.dailyRoot, {
    commitment: "confirmed",
  });
  if (
    !dailyRoot.exists ||
    dailyRoot.executable ||
    dailyRoot.data.length === 0
  ) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      "The TxLINE daily-root account is unavailable.",
      {
        status: 422,
      },
    );
  }
  requireTxlineOwnedRoot(dailyRoot.programAddress);
  if (dailyRoot.programAddress !== TXLINE_DEVNET_PROGRAM_ADDRESS) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      "The root is not owned by the configured TxLINE program.",
      {
        status: 422,
      },
    );
  }

  const computeBudget = getSetComputeUnitLimitInstruction({ units: 1_400_000 });
  const resolve = getResolveMarketInstruction({
    market: marketAddress,
    dailyRoot: proof.dailyRoot,
    rootBump: proof.rootBump,
    validationInput: proof.validationInput,
  });
  const sent = await sendInstructions({
    rpc,
    feePayer: keeper,
    instructions: [computeBudget, resolve],
  });
  return {
    alreadyResolved: false,
    resolveSignature: sent.signature,
    transactionBytes: sent.transactionBytes,
    computeUnitsConsumed: sent.computeUnitsConsumed?.toString() ?? null,
    result: await getMarketResponse({
      rpcUrl: env.solanaRpcUrl,
      market: marketAddress,
      sequence: env.sequence,
      resolveSignature: sent.signature,
    }),
  };
}
