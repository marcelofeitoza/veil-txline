import "server-only";

import { Buffer } from "node:buffer";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import {
  AccountRole,
  address,
  createKeyPairSignerFromBytes,
  createSignableMessage,
  fetchEncodedAccount,
  getAddressEncoder,
  getProgramDerivedAddress,
  signature as parseSignature,
  type Address,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";

import {
  TXLINE_DEVNET_ORIGIN,
  TXLINE_DEVNET_PROGRAM,
  TXLINE_DEVNET_TOKEN_MINT,
  TXLINE_FREE_SERVICE_LEVEL,
  TXLINE_SUBSCRIPTION_WEEKS,
  encodeTxlineFreeSubscribeInstruction,
  parseTxlineCredentialResponse,
  txlineActivationMessage,
  type TxlineBootstrapInvocation,
} from "./txline-bootstrap-config";
import {
  assertSolanaNetwork,
  createSolanaRpcClient,
  sendInstructions,
} from "./solana";

const TOKEN_2022_PROGRAM = address(
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
);
const ASSOCIATED_TOKEN_PROGRAM = address(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);
const SYSTEM_PROGRAM = address("11111111111111111111111111111111");
const TXLINE_PROGRAM = address(TXLINE_DEVNET_PROGRAM);
const TXLINE_TOKEN_MINT = address(TXLINE_DEVNET_TOKEN_MINT);
const MIN_SUBSCRIBER_LAMPORTS = 20_000_000n;
const MAX_HTTP_BODY_BYTES = 16_384;
const addressEncoder = getAddressEncoder();

export interface TxlineBootstrapResult {
  readonly subscriber: string;
  readonly subscriptionSignature: string;
  readonly reusedSubscription: boolean;
  readonly credentialsPath: string;
  readonly evidencePath: string;
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'"'"'`)}'`;
}

function requireHttpsDevnetRpc(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") {
    throw new Error(
      "SOLANA_RPC_URL must be an HTTPS devnet endpoint without userinfo.",
    );
  }
  return value;
}

function readProjectKeypair(
  repoRoot: string,
  source: NodeJS.ProcessEnv,
): Promise<KeyPairSigner> {
  const configured =
    source.TXLINE_SUBSCRIBER_KEYPAIR ??
    join(repoRoot, ".keys", "veil-txline-subscriber-keypair.json");
  const keypairPath = resolve(repoRoot, configured);
  const keysRoot = realpathSync(join(repoRoot, ".keys"));
  if (lstatSync(keypairPath).isSymbolicLink()) {
    throw new Error("The TxLINE subscriber keypair may not be a symlink.");
  }
  if (realpathSync(dirname(keypairPath)) !== keysRoot) {
    throw new Error(
      "The TxLINE subscriber keypair must be directly under this project’s .keys/.",
    );
  }
  if ((statSync(keypairPath).mode & 0o077) !== 0) {
    throw new Error(
      "The TxLINE subscriber keypair must have owner-only permissions.",
    );
  }
  const parsed: unknown = JSON.parse(readFileSync(keypairPath, "utf8"));
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 64 ||
    parsed.some(
      (value) =>
        !Number.isInteger(value) || Number(value) < 0 || Number(value) > 255,
    )
  ) {
    throw new Error(
      "The TxLINE subscriber keypair must contain exactly 64 key bytes.",
    );
  }
  return createKeyPairSignerFromBytes(
    Uint8Array.from(parsed as number[]),
    false,
  );
}

async function deriveAssociatedTokenAddress(owner: Address): Promise<Address> {
  const [ata] = await getProgramDerivedAddress({
    programAddress: ASSOCIATED_TOKEN_PROGRAM,
    seeds: [
      addressEncoder.encode(owner),
      addressEncoder.encode(TOKEN_2022_PROGRAM),
      addressEncoder.encode(TXLINE_TOKEN_MINT),
    ],
  });
  return ata;
}

async function buildSubscribeInstruction(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  subscriber: Address,
): Promise<Instruction> {
  const [[pricingMatrix], [treasuryPda]] = await Promise.all([
    getProgramDerivedAddress({
      programAddress: TXLINE_PROGRAM,
      seeds: [new TextEncoder().encode("pricing_matrix")],
    }),
    getProgramDerivedAddress({
      programAddress: TXLINE_PROGRAM,
      seeds: [new TextEncoder().encode("token_treasury_v2")],
    }),
  ]);
  const [userTokenAccount, treasuryVault] = await Promise.all([
    deriveAssociatedTokenAddress(subscriber),
    deriveAssociatedTokenAddress(treasuryPda),
  ]);
  const [program, pricing, mint, vault, userToken] = await Promise.all([
    fetchEncodedAccount(rpc, TXLINE_PROGRAM, { commitment: "confirmed" }),
    fetchEncodedAccount(rpc, pricingMatrix, { commitment: "confirmed" }),
    fetchEncodedAccount(rpc, TXLINE_TOKEN_MINT, { commitment: "confirmed" }),
    fetchEncodedAccount(rpc, treasuryVault, { commitment: "confirmed" }),
    fetchEncodedAccount(rpc, userTokenAccount, { commitment: "confirmed" }),
  ]);
  if (!program.exists || !program.executable) {
    throw new Error("The real TxLINE devnet program is not executable.");
  }
  if (!pricing.exists || pricing.programAddress !== TXLINE_PROGRAM) {
    throw new Error("The TxLINE devnet pricing matrix is unavailable.");
  }
  if (!mint.exists || mint.programAddress !== TOKEN_2022_PROGRAM) {
    throw new Error("The pinned TxLINE devnet Token-2022 mint is unavailable.");
  }
  if (!vault.exists || vault.programAddress !== TOKEN_2022_PROGRAM) {
    throw new Error("The TxLINE devnet treasury vault is unavailable.");
  }
  if (userToken.exists) {
    if (
      userToken.programAddress !== TOKEN_2022_PROGRAM ||
      userToken.data.length < 72
    ) {
      throw new Error("The subscriber TxLINE token account is malformed.");
    }
    const amount = new DataView(
      userToken.data.buffer,
      userToken.data.byteOffset,
      userToken.data.byteLength,
    ).getBigUint64(64, true);
    if (amount !== 0n) {
      throw new Error(
        "Refusing free-tier bootstrap because the subscriber holds TxL that could be charged.",
      );
    }
  }
  return {
    programAddress: TXLINE_PROGRAM,
    accounts: [
      { address: subscriber, role: AccountRole.WRITABLE_SIGNER },
      { address: pricingMatrix, role: AccountRole.READONLY },
      { address: TXLINE_TOKEN_MINT, role: AccountRole.READONLY },
      { address: userTokenAccount, role: AccountRole.WRITABLE },
      { address: treasuryVault, role: AccountRole.WRITABLE },
      { address: treasuryPda, role: AccountRole.READONLY },
      { address: TOKEN_2022_PROGRAM, role: AccountRole.READONLY },
      { address: SYSTEM_PROGRAM, role: AccountRole.READONLY },
      { address: ASSOCIATED_TOKEN_PROGRAM, role: AccountRole.READONLY },
    ],
    data: encodeTxlineFreeSubscribeInstruction(),
  };
}

async function readBodyUnderLimit(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_HTTP_BODY_BYTES) {
    throw new Error("TxLINE returned an oversized credential response.");
  }
  if (response.body === null)
    throw new Error("TxLINE returned an empty credential response.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > MAX_HTTP_BODY_BYTES) {
      await reader.cancel();
      throw new Error("TxLINE returned an oversized credential response.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("TxLINE returned malformed credential text.");
  }
}

async function startGuestSession(): Promise<string> {
  const response = await fetch(`${TXLINE_DEVNET_ORIGIN}/auth/guest/start`, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(
      `TxLINE guest authentication returned HTTP ${String(response.status)}.`,
    );
  }
  return parseTxlineCredentialResponse(
    await readBodyUnderLimit(response),
    "guest JWT",
  );
}

async function activateToken(
  signer: KeyPairSigner,
  subscriptionSignature: string,
  guestJwt: string,
): Promise<string> {
  const message = createSignableMessage(
    txlineActivationMessage(subscriptionSignature, guestJwt),
  );
  const [signed] = await signer.signMessages([message]);
  const signature = signed?.[signer.address];
  if (signature === undefined || signature.length !== 64) {
    throw new Error(
      "The subscriber could not sign the TxLINE activation message.",
    );
  }
  const response = await fetch(`${TXLINE_DEVNET_ORIGIN}/api/token/activate`, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${guestJwt}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      txSig: subscriptionSignature,
      walletSignature: Buffer.from(signature).toString("base64"),
      leagues: [],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(
      `TxLINE token activation returned HTTP ${String(response.status)}.`,
    );
  }
  return parseTxlineCredentialResponse(
    await readBodyUnderLimit(response),
    "API token",
  );
}

function writeCredentialFile(
  path: string,
  values: Readonly<Record<string, string>>,
): void {
  mkdirSync(dirname(path), { recursive: true });
  const body = Object.entries(values)
    .map(([key, value]) => `export ${key}=${shellQuote(value)}`)
    .join("\n");
  writeFileSync(path, `${body}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
}

async function requireConfirmedSubscription(
  rpc: ReturnType<typeof createSolanaRpcClient>,
  signature: string,
): Promise<void> {
  const statuses = await rpc
    .getSignatureStatuses([parseSignature(signature)], {
      searchTransactionHistory: true,
    })
    .send();
  const status = statuses.value[0];
  if (
    status?.err ||
    (status?.confirmationStatus !== "confirmed" &&
      status?.confirmationStatus !== "finalized")
  ) {
    throw new Error(
      "TXLINE_SUBSCRIPTION_SIGNATURE is not a confirmed transaction.",
    );
  }
}

export async function runTxlineBootstrap(input: {
  readonly repoRoot: string;
  readonly invocation: TxlineBootstrapInvocation;
  readonly source?: NodeJS.ProcessEnv;
}): Promise<TxlineBootstrapResult> {
  const source = input.source ?? process.env;
  if (source.VEIL_NETWORK !== "devnet") {
    throw new Error("TxLINE credential bootstrap is devnet-only.");
  }
  const rpcUrl = requireHttpsDevnetRpc(source.SOLANA_RPC_URL ?? "");
  const signer = await readProjectKeypair(input.repoRoot, source);
  const rpc = createSolanaRpcClient(rpcUrl);
  await assertSolanaNetwork(rpcUrl, "devnet");
  const balance = await rpc
    .getBalance(signer.address, { commitment: "confirmed" })
    .send();
  if (balance.value < MIN_SUBSCRIBER_LAMPORTS) {
    throw new Error(
      `TxLINE subscriber ${signer.address} needs at least ${MIN_SUBSCRIBER_LAMPORTS.toString()} devnet lamports.`,
    );
  }

  const guestJwt = await startGuestSession();
  let subscriptionSignature = input.invocation.existingSubscriptionSignature;
  const reusedSubscription = subscriptionSignature !== undefined;
  if (subscriptionSignature === undefined) {
    const subscribe = await buildSubscribeInstruction(rpc, signer.address);
    subscriptionSignature = (
      await sendInstructions({
        rpc,
        feePayer: signer,
        instructions: [subscribe],
      })
    ).signature;
  } else {
    await requireConfirmedSubscription(rpc, subscriptionSignature);
  }

  const artifactRoot = join(input.repoRoot, "artifacts", "devnet");
  const credentialsPath = join(artifactRoot, "txline-credentials.env");
  writeCredentialFile(credentialsPath, {
    TXLINE_GUEST_JWT: guestJwt,
    TXLINE_SUBSCRIPTION_SIGNATURE: subscriptionSignature,
  });

  const apiToken = await activateToken(signer, subscriptionSignature, guestJwt);
  writeCredentialFile(credentialsPath, {
    TXLINE_GUEST_JWT: guestJwt,
    TXLINE_API_TOKEN: apiToken,
    TXLINE_SUBSCRIPTION_SIGNATURE: subscriptionSignature,
  });
  const evidencePath = join(artifactRoot, "txline-bootstrap.json");
  const evidence = {
    schema: "veil-txline-bootstrap-v1",
    activatedAt: new Date().toISOString(),
    network: "solana-devnet",
    subscriber: signer.address,
    subscriptionSignature,
    reusedSubscription,
    serviceLevel: TXLINE_FREE_SERVICE_LEVEL,
    weeks: TXLINE_SUBSCRIPTION_WEEKS,
    selectedLeagues: [],
    txlineProgram: TXLINE_DEVNET_PROGRAM,
    tokenMint: TXLINE_DEVNET_TOKEN_MINT,
  };
  writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, {
    mode: 0o600,
  });
  chmodSync(evidencePath, 0o600);
  return {
    subscriber: signer.address,
    subscriptionSignature,
    reusedSubscription,
    credentialsPath: relative(input.repoRoot, credentialsPath),
    evidencePath: relative(input.repoRoot, evidencePath),
  };
}
