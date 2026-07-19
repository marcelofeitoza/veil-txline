import {
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  VEIL_PROGRAM_ADDRESS,
} from "@veil/client";

import {
  isSupportedNetwork,
  networkEndpointsMatch,
  type VeilNetwork,
} from "./network-profile";

export interface PublicConfig {
  readonly network: "solana-devnet" | "surfpool-local";
  readonly networkLabel: "SOLANA DEVNET" | "SURFPOOL LOCAL";
  readonly programAddress: string;
  readonly txlineProgramAddress: string;
  readonly publicRpcUrl: string;
  readonly explorerCluster: "devnet" | null;
  readonly buildSha: string;
  readonly demo: {
    readonly enabled: boolean;
    readonly mode: "historical_replay";
    readonly fixtureId: string | null;
    readonly participant1: string;
    readonly participant2: string;
    readonly question: string;
    readonly fixedStakeLamports: string;
    readonly commitWindowSeconds: number;
  };
}

export function getPublicConfig(
  source: NodeJS.ProcessEnv = process.env,
): PublicConfig {
  const supportedNetwork = isSupportedNetwork(source.VEIL_NETWORK);
  const runtimeNetwork: VeilNetwork =
    source.VEIL_NETWORK === "devnet" ? "devnet" : "surfpool";
  const isSurfpool = runtimeNetwork === "surfpool";
  const participant1 = source.TXLINE_PARTICIPANT_1?.trim() || "Participant 1";
  const participant2 = source.TXLINE_PARTICIPANT_2?.trim() || "Participant 2";
  const fixtureId = source.TXLINE_REPLAY_FIXTURE_ID?.trim() || null;
  const sequence = source.TXLINE_REPLAY_SEQUENCE?.trim();
  const proofTimestamp = source.TXLINE_REPLAY_PROOF_TIMESTAMP_MS?.trim();
  const positiveInteger = /^[1-9]\d*$/u;
  const publicRpcUrl =
    source.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    (isSurfpool ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com");
  const endpointsMatch =
    source.SOLANA_RPC_URL !== undefined &&
    source.TXLINE_BASE_URL !== undefined &&
    networkEndpointsMatch({
      network: runtimeNetwork,
      solanaRpcUrl: source.SOLANA_RPC_URL,
      txlineBaseUrl: source.TXLINE_BASE_URL,
      publicRpcUrl,
    });
  const enabled = Boolean(
    supportedNetwork &&
    endpointsMatch &&
    fixtureId !== null &&
    positiveInteger.test(fixtureId) &&
    sequence !== undefined &&
    positiveInteger.test(sequence) &&
    proofTimestamp !== undefined &&
    positiveInteger.test(proofTimestamp) &&
    source.TXLINE_GUEST_JWT &&
    source.TXLINE_API_TOKEN &&
    source.VEIL_DEMO_AUTHORITY_SECRET &&
    source.VEIL_SESSION_HMAC_SECRET,
  );
  return {
    network: isSurfpool ? "surfpool-local" : "solana-devnet",
    networkLabel: isSurfpool ? "SURFPOOL LOCAL" : "SOLANA DEVNET",
    programAddress: VEIL_PROGRAM_ADDRESS,
    txlineProgramAddress: TXLINE_DEVNET_PROGRAM_ADDRESS,
    publicRpcUrl,
    explorerCluster: isSurfpool ? null : "devnet",
    buildSha: source.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || "local",
    demo: {
      enabled,
      mode: "historical_replay",
      fixtureId,
      participant1,
      participant2,
      question: `Did ${participant1} finish with a strictly greater full-game score than ${participant2}?`,
      fixedStakeLamports: source.VEIL_FIXED_STAKE_LAMPORTS ?? "10000000",
      commitWindowSeconds: Number(source.VEIL_COMMIT_WINDOW_SECONDS ?? "90"),
    },
  };
}
