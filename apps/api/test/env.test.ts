import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getResolverEnv } from "../src/env";

const validLocalEnv = {
  SOLANA_RPC_URL: "http://127.0.0.1:8899",
  TXLINE_BASE_URL: "http://127.0.0.1:3911",
  TXLINE_GUEST_JWT: "guest",
  TXLINE_API_TOKEN: "token",
  TXLINE_REPLAY_FIXTURE_ID: "42",
  TXLINE_REPLAY_SEQUENCE: "77",
  TXLINE_REPLAY_PROOF_TIMESTAMP_MS: "1700000000000",
  VEIL_DEMO_AUTHORITY_SECRET: "[]",
  VEIL_SESSION_HMAC_SECRET: "a".repeat(32),
};

describe("resolver environment", () => {
  it("requires non-zero proof-selection integers", () => {
    expect(() =>
      getResolverEnv({ ...validLocalEnv, TXLINE_REPLAY_SEQUENCE: "0" }),
    ).toThrow(/not configured/u);
  });

  it("keeps Surfpool credentials on loopback endpoints", () => {
    expect(() =>
      getResolverEnv({
        ...validLocalEnv,
        TXLINE_BASE_URL: "https://txline-dev.txodds.com",
      }),
    ).toThrow(/network endpoints/u);
    expect(() =>
      getResolverEnv({
        ...validLocalEnv,
        TXLINE_BASE_URL: "ftp://127.0.0.1:3911",
      }),
    ).toThrow(/network endpoints/u);
  });

  it("allowlists the TxLINE devnet API host", () => {
    expect(
      getResolverEnv({
        ...validLocalEnv,
        VEIL_NETWORK: "devnet",
        SOLANA_RPC_URL: "https://api.devnet.solana.com",
        TXLINE_BASE_URL: "https://txline-dev.txodds.com",
      }).network,
    ).toBe("devnet");
    expect(() =>
      getResolverEnv({
        ...validLocalEnv,
        VEIL_NETWORK: "devnet",
        SOLANA_RPC_URL: "https://api.devnet.solana.com",
        TXLINE_BASE_URL: "https://example.com",
      }),
    ).toThrow(/network endpoints/u);
    expect(() =>
      getResolverEnv({
        ...validLocalEnv,
        VEIL_NETWORK: "devnet",
        SOLANA_RPC_URL: "https://api.devnet.solana.com",
        TXLINE_BASE_URL: "https://txline-dev.txodds.com:444",
      }),
    ).toThrow(/network endpoints/u);
  });

  it("does not configure funding above the advertised identity cap", () => {
    expect(() =>
      getResolverEnv({
        ...validLocalEnv,
        VEIL_DEMO_FUNDING_LAMPORTS: "100",
        VEIL_DEMO_BALANCE_CAP_LAMPORTS: "99",
      }),
    ).toThrow(/windows or funding/u);
  });
});
