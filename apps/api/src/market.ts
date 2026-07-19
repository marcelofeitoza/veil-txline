import {
  address,
  fetchEncodedAccount,
  getAddressDecoder,
  type Address,
} from "@solana/kit";
import {
  bytesToHex,
  decodeMarket,
  decodePosition,
  deriveMarketPda,
  MarketMode,
  MarketStatus,
  PositionState,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  UNSET_OUTCOME,
  VEIL_PROGRAM_ADDRESS,
  type DecodedMarket,
  type DecodedPosition,
} from "@veil/client";

import { ApiError } from "./errors";
import { createSolanaRpcClient } from "./solana";
import type {
  MarketReadModel,
  MarketResponse,
  PositionReadModel,
  SettlementReceipt,
} from "./types";

const ZERO_ADDRESS = getAddressDecoder().decode(new Uint8Array(32));

const MARKET_STATUS_NAMES = {
  [MarketStatus.Open]: "open",
  [MarketStatus.Reveal]: "reveal",
  [MarketStatus.Claims]: "claims",
  [MarketStatus.Refunds]: "refunds",
  [MarketStatus.Closed]: "closed",
} as const;

const POSITION_STATE_NAMES = {
  [PositionState.Committed]: "committed",
  [PositionState.Revealed]: "revealed",
  [PositionState.Claimed]: "claimed",
  [PositionState.Refunded]: "refunded",
} as const;

export function parseAddress(value: string): Address {
  try {
    return address(value);
  } catch (error) {
    throw new ApiError("INVALID_REQUEST", "Expected a valid Solana address.", {
      status: 400,
      cause: error,
    });
  }
}

export async function fetchDecodedMarket(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  marketAddress: Address,
): Promise<DecodedMarket> {
  const account = await fetchEncodedAccount(rpc, marketAddress, {
    commitment: "confirmed",
  });
  if (!account.exists) {
    throw new ApiError(
      "MARKET_NOT_FOUND",
      "The Veil market does not exist on the configured network.",
      {
        status: 404,
      },
    );
  }
  if (account.programAddress !== VEIL_PROGRAM_ADDRESS || account.executable) {
    throw new ApiError(
      "INVALID_REQUEST",
      "The address is not a Veil market account.",
      {
        status: 422,
      },
    );
  }
  let decoded: DecodedMarket;
  try {
    decoded = decodeMarket(account.data);
  } catch (error) {
    throw new ApiError(
      "INVALID_REQUEST",
      "The market account has an invalid Veil layout.",
      {
        status: 422,
        cause: error,
      },
    );
  }
  const [canonical] = await deriveMarketPda(
    decoded.authority,
    decoded.marketId,
  );
  if (canonical !== marketAddress) {
    throw new ApiError(
      "INVALID_REQUEST",
      "The market account is not the canonical PDA.",
      {
        status: 422,
      },
    );
  }
  return decoded;
}

function marketModel(
  addressValue: Address,
  market: DecodedMarket,
): MarketReadModel {
  const resolved = market.status !== MarketStatus.Open;
  return {
    address: addressValue,
    authority: market.authority,
    sweepRecipient: market.sweepRecipient,
    marketId: market.marketId.toString(),
    fixtureId: market.fixtureId.toString(),
    status: MARKET_STATUS_NAMES[market.status],
    mode: market.mode === MarketMode.Live ? "live" : "historical_replay",
    fixedStakeLamports: market.fixedStake.toString(),
    commitDeadline: market.commitDeadline.toString(),
    resolutionDeadline: market.resolutionDeadline.toString(),
    revealDeadline: market.revealDeadline.toString(),
    settlementDeadline: market.settlementDeadline.toString(),
    revealDuration: market.revealDuration.toString(),
    settlementDuration: market.settlementDuration.toString(),
    totalPositions: market.totalPositions.toString(),
    totalLockedLamports: market.totalLocked.toString(),
    revealedWinners: market.revealedWinners.toString(),
    payoutPerWinnerLamports: market.payoutPerWinner.toString(),
    totalPaidLamports: market.totalPaid.toString(),
    totalRefundedLamports: market.totalRefunded.toString(),
    sweptLamports: market.sweptAmount.toString(),
    resolvedAt: market.resolvedAt.toString(),
    proofTimestampMs: market.proofTimestampMs.toString(),
    score0: resolved ? market.score0 : null,
    score1: resolved ? market.score1 : null,
    winningOutcome:
      market.winningOutcome === UNSET_OUTCOME ? null : market.winningOutcome,
    dailyRoot: resolved ? market.dailyRoot : null,
    epochDay: resolved ? market.epochDay : null,
  };
}

function positionModel(
  addressValue: Address,
  position: DecodedPosition,
): PositionReadModel {
  return {
    address: addressValue,
    state: POSITION_STATE_NAMES[position.state],
    commitment: bytesToHex(position.commitment),
    funder: position.funder,
    recipient: position.recipient === ZERO_ADDRESS ? null : position.recipient,
    stakeLamports: position.stake.toString(),
    outcome: position.outcome === UNSET_OUTCOME ? null : position.outcome,
  };
}

export function settlementReceipt(
  market: DecodedMarket,
  sequence: bigint,
  resolveSignature?: string,
): SettlementReceipt | undefined {
  if (market.status === MarketStatus.Open || market.dailyRoot === ZERO_ADDRESS)
    return undefined;
  return {
    ...(resolveSignature === undefined ? {} : { resolveSignature }),
    proofBoundOnChain: {
      fixtureId: market.fixtureId.toString(),
      proofTimestampMs: market.proofTimestampMs.toString(),
      period: 100,
      scoreKey0: 1,
      scoreKey1: 2,
      score0: market.score0,
      score1: market.score1,
      dailyRoot: market.dailyRoot,
      epochDay: market.epochDay,
    },
    apiSelectedMetadata: {
      sequence: sequence.toString(),
      action: "game_finalised",
      statusId: 100,
    },
    limitation:
      "Sequence, action, and status are API-selected metadata; they are not fields in TxLINE's V2 on-chain payload.",
  };
}

export async function getMarketResponse(input: {
  readonly rpcUrl: string;
  readonly market: string;
  readonly position?: string;
  readonly sequence?: bigint;
  readonly resolveSignature?: string;
}): Promise<MarketResponse> {
  const rpc = createSolanaRpcClient(input.rpcUrl);
  const marketAddress = parseAddress(input.market);
  const market = await fetchDecodedMarket(rpc, marketAddress);
  let positionResult: PositionReadModel | undefined;
  if (input.position !== undefined) {
    const positionAddress = parseAddress(input.position);
    const account = await fetchEncodedAccount(rpc, positionAddress, {
      commitment: "confirmed",
    });
    if (!account.exists || account.programAddress !== VEIL_PROGRAM_ADDRESS) {
      throw new ApiError(
        "MARKET_NOT_FOUND",
        "The requested Veil position does not exist.",
        {
          status: 404,
        },
      );
    }
    const decoded = decodePosition(account.data);
    if (decoded.market !== marketAddress) {
      throw new ApiError(
        "INVALID_REQUEST",
        "The position belongs to another market.",
        {
          status: 422,
        },
      );
    }
    positionResult = positionModel(positionAddress, decoded);
  }
  const receipt =
    input.sequence === undefined
      ? undefined
      : settlementReceipt(market, input.sequence, input.resolveSignature);
  return {
    market: marketModel(marketAddress, market),
    ...(positionResult === undefined ? {} : { position: positionResult }),
    ...(receipt === undefined ? {} : { receipt }),
    serverUnixSeconds: Math.floor(Date.now() / 1_000).toString(),
    fetchedAt: new Date().toISOString(),
  };
}

export function requireTxlineOwnedRoot(programAddress: Address): void {
  if (programAddress !== TXLINE_DEVNET_PROGRAM_ADDRESS) {
    throw new ApiError(
      "PROOF_SHAPE_INVALID",
      "The TxLINE daily root has the wrong owner.",
      {
        status: 422,
      },
    );
  }
}
