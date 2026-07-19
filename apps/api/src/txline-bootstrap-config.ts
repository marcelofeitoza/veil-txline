export const TXLINE_BOOTSTRAP_CONFIRMATION = "--confirm-devnet-bootstrap";
export const TXLINE_DEVNET_PROGRAM =
  "6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J";
export const TXLINE_DEVNET_TOKEN_MINT =
  "4Zao8ocPhmMgq7PdsYWyxvqySMGx7xb9cMftPMkEokRG"; // gitleaks:allow -- public devnet mint, not a credential.
export const TXLINE_DEVNET_ORIGIN = "https://txline-dev.txodds.com";
export const TXLINE_FREE_SERVICE_LEVEL = 1;
export const TXLINE_SUBSCRIPTION_WEEKS = 4;
export const TXLINE_SUBSCRIBE_DISCRIMINATOR = new Uint8Array([
  254, 28, 191, 138, 156, 179, 183, 53,
]);

export interface TxlineBootstrapInvocation {
  readonly existingSubscriptionSignature?: string;
}

export function parseTxlineBootstrapInvocation(
  rawArgs: readonly string[],
  source: NodeJS.ProcessEnv,
): TxlineBootstrapInvocation {
  const args = rawArgs.filter((value) => value !== "--");
  if (args.length !== 1 || args[0] !== TXLINE_BOOTSTRAP_CONFIRMATION) {
    throw new Error(
      `Refusing TxLINE credential bootstrap without ${TXLINE_BOOTSTRAP_CONFIRMATION}.`,
    );
  }
  if (source.VEIL_NETWORK !== "devnet") {
    throw new Error(
      "VEIL_NETWORK must be exactly devnet for TxLINE bootstrap.",
    );
  }
  if (source.SOLANA_RPC_URL === undefined) {
    throw new Error("SOLANA_RPC_URL is required for TxLINE bootstrap.");
  }
  const signature = source.TXLINE_SUBSCRIPTION_SIGNATURE?.trim();
  return signature === undefined || signature.length === 0
    ? {}
    : { existingSubscriptionSignature: signature };
}

export function encodeTxlineFreeSubscribeInstruction(): Uint8Array {
  const data = new Uint8Array(TXLINE_SUBSCRIBE_DISCRIMINATOR.length + 3);
  data.set(TXLINE_SUBSCRIBE_DISCRIMINATOR);
  const view = new DataView(data.buffer);
  view.setUint16(
    TXLINE_SUBSCRIBE_DISCRIMINATOR.length,
    TXLINE_FREE_SERVICE_LEVEL,
    true,
  );
  view.setUint8(
    TXLINE_SUBSCRIBE_DISCRIMINATOR.length + 2,
    TXLINE_SUBSCRIPTION_WEEKS,
  );
  return data;
}

export function txlineActivationMessage(
  subscriptionSignature: string,
  guestJwt: string,
): string {
  return `${subscriptionSignature}::${guestJwt}`;
}

export function parseTxlineCredentialResponse(
  body: string,
  label: string,
): string {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    // TxLINE's documented Axios example accepts either `{ token }` or the raw
    // response body. Fetch does not decode a plain-text token as JSON for us.
    value = body.trim();
  }
  const token =
    typeof value === "string"
      ? value.trim()
      : typeof value === "object" && value !== null && "token" in value
        ? (value as { readonly token?: unknown }).token
        : undefined;
  if (
    typeof token !== "string" ||
    token.length < 16 ||
    token.length > 8_192 ||
    !/^[A-Za-z0-9._~+/=-]+$/u.test(token)
  ) {
    throw new Error(`TxLINE returned a malformed ${label}.`);
  }
  return token;
}
