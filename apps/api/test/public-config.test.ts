import { describe, expect, it } from "vitest";

import { getPublicConfig } from "../src/public-config";

describe("public network configuration", () => {
  it("defaults development to Surfpool without publishing Explorer links", () => {
    const config = getPublicConfig({});

    expect(config.network).toBe("surfpool-local");
    expect(config.networkLabel).toBe("SURFPOOL LOCAL");
    expect(config.publicRpcUrl).toBe("http://127.0.0.1:8899");
    expect(config.explorerCluster).toBeNull();
  });

  it("selects the final devnet profile only when explicitly configured", () => {
    const config = getPublicConfig({ VEIL_NETWORK: "devnet" });

    expect(config.network).toBe("solana-devnet");
    expect(config.networkLabel).toBe("SOLANA DEVNET");
    expect(config.publicRpcUrl).toBe("https://api.devnet.solana.com");
    expect(config.explorerCluster).toBe("devnet");
  });

  it("does not enable a demo with a zero fixture, sequence, or timestamp", () => {
    const common = {
      SOLANA_RPC_URL: "http://127.0.0.1:8899",
      TXLINE_BASE_URL: "http://127.0.0.1:9090",
      TXLINE_GUEST_JWT: "guest",
      TXLINE_API_TOKEN: "token",
      VEIL_DEMO_AUTHORITY_SECRET: "secret",
      VEIL_SESSION_HMAC_SECRET: "a".repeat(32),
    };

    expect(
      getPublicConfig({
        ...common,
        TXLINE_REPLAY_FIXTURE_ID: "0",
        TXLINE_REPLAY_SEQUENCE: "77",
        TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "1700000000000",
      }).demo.enabled,
    ).toBe(false);
    expect(
      getPublicConfig({
        ...common,
        TXLINE_REPLAY_FIXTURE_ID: "42",
        TXLINE_REPLAY_SEQUENCE: "0",
        TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "1700000000000",
      }).demo.enabled,
    ).toBe(false);
    expect(
      getPublicConfig({
        ...common,
        TXLINE_REPLAY_FIXTURE_ID: "42",
        TXLINE_REPLAY_SEQUENCE: "77",
        TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "0",
      }).demo.enabled,
    ).toBe(false);
  });

  it("enables only endpoints coherent with the selected network profile", () => {
    const configured = {
      SOLANA_RPC_URL: "http://127.0.0.1:8899",
      NEXT_PUBLIC_SOLANA_RPC_URL: "http://127.0.0.1:8899",
      TXLINE_BASE_URL: "http://127.0.0.1:9090",
      TXLINE_GUEST_JWT: "guest",
      TXLINE_API_TOKEN: "token",
      TXLINE_REPLAY_FIXTURE_ID: "42",
      TXLINE_REPLAY_SEQUENCE: "77",
      TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "1700000000000",
      VEIL_DEMO_AUTHORITY_SECRET: "secret",
      VEIL_SESSION_HMAC_SECRET: "a".repeat(32),
    };

    expect(getPublicConfig(configured).demo.enabled).toBe(true);
    expect(
      getPublicConfig({
        ...configured,
        SOLANA_RPC_URL: "https://api.devnet.solana.com",
      }).demo.enabled,
    ).toBe(false);
    expect(
      getPublicConfig({ ...configured, VEIL_NETWORK: "mainnet" }).demo.enabled,
    ).toBe(false);

    const devnet = {
      ...configured,
      VEIL_NETWORK: "devnet",
      SOLANA_RPC_URL: "https://api.devnet.solana.com",
      NEXT_PUBLIC_SOLANA_RPC_URL: "https://api.devnet.solana.com",
      TXLINE_BASE_URL: "https://txline-dev.txodds.com",
    };
    expect(getPublicConfig(devnet).demo.enabled).toBe(true);
    expect(
      getPublicConfig({
        ...devnet,
        NEXT_PUBLIC_SOLANA_RPC_URL: "http://127.0.0.1:8899",
      }).demo.enabled,
    ).toBe(false);
  });
});
