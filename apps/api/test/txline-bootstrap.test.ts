import { describe, expect, it } from "vitest";

import {
  TXLINE_BOOTSTRAP_CONFIRMATION,
  TXLINE_SUBSCRIBE_DISCRIMINATOR,
  encodeTxlineFreeSubscribeInstruction,
  parseTxlineCredentialResponse,
  parseTxlineBootstrapInvocation,
  txlineActivationMessage,
} from "../src/txline-bootstrap-config.js";

describe("Anchor-free TxLINE bootstrap contract", () => {
  const env = {
    VEIL_NETWORK: "devnet",
    SOLANA_RPC_URL: "https://api.devnet.solana.com",
  };

  it("requires an explicit devnet mutation guard", () => {
    expect(() => parseTxlineBootstrapInvocation([], env)).toThrow(
      TXLINE_BOOTSTRAP_CONFIRMATION,
    );
    expect(() =>
      parseTxlineBootstrapInvocation([TXLINE_BOOTSTRAP_CONFIRMATION], {
        ...env,
        VEIL_NETWORK: "surfpool",
      }),
    ).toThrow(/exactly devnet/u);
  });

  it("encodes the pinned subscribe discriminator, service level, and weeks", () => {
    const data = encodeTxlineFreeSubscribeInstruction();
    expect([...data.slice(0, 8)]).toEqual([...TXLINE_SUBSCRIBE_DISCRIMINATOR]);
    expect(data).toHaveLength(11);
    expect(new DataView(data.buffer).getUint16(8, true)).toBe(1);
    expect(data[10]).toBe(4);
  });

  it("uses the exact empty-league activation preimage", () => {
    expect(txlineActivationMessage("subscription-signature", "guest-jwt")).toBe(
      "subscription-signature::guest-jwt",
    );
  });

  it("supports activation recovery with an existing subscription signature", () => {
    expect(
      parseTxlineBootstrapInvocation([TXLINE_BOOTSTRAP_CONFIRMATION], {
        ...env,
        TXLINE_SUBSCRIPTION_SIGNATURE: "confirmed-signature",
      }),
    ).toEqual({ existingSubscriptionSignature: "confirmed-signature" });
  });

  it("accepts the documented object and observed plain-text token shapes", () => {
    expect(
      parseTxlineCredentialResponse(
        JSON.stringify({ token: "documented-token-value" }),
        "API token",
      ),
    ).toBe("documented-token-value");
    expect(
      parseTxlineCredentialResponse(
        "observed-plain-token-value\n",
        "API token",
      ),
    ).toBe("observed-plain-token-value");
  });

  it("rejects non-token response bodies without echoing them", () => {
    const secretLikeBody =
      "<html>upstream failure contains secret-value</html>";
    expect(() =>
      parseTxlineCredentialResponse(secretLikeBody, "API token"),
    ).toThrow("TxLINE returned a malformed API token.");
    try {
      parseTxlineCredentialResponse(secretLikeBody, "API token");
    } catch (error: unknown) {
      expect(String(error)).not.toContain(secretLikeBody);
    }
  });
});
