#!/usr/bin/env node

import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const SYNTHETIC_VECTOR = JSON.parse(
  readFileSync(
    join(REPO_ROOT, "tests", "vectors", "txline-v2-synthetic.json"),
    "utf8",
  ),
);
if (SYNTHETIC_VECTOR.synthetic !== true) {
  throw new Error("the local TxLINE fixture must use a synthetic vector");
}

const VEIL_PROGRAM_ID = "2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ";
const TXLINE_PROGRAM_ID = "6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J";
const TXLINE_DAILY_ROOT = SYNTHETIC_VECTOR.expected.dailyRoot;
const TXLINE_FIXTURE_ID = SYNTHETIC_VECTOR.input.fixtureId;
const TXLINE_SEQUENCE = "77";
const TXLINE_PROOF_TIMESTAMP_MS = SYNTHETIC_VECTOR.input.timestampMs;
const TXLINE_GUEST_JWT = "surfpool-local-guest-jwt";
const TXLINE_API_TOKEN = "surfpool-local-api-token";
const VEIL_SESSION_HMAC_SECRET = "veil-surfpool-session-hmac-secret-v1";

function sequentialBytes(specification) {
  const start = Number.parseInt(specification.sequentialBytesFromHex, 16);
  return Array.from({ length: 32 }, (_, index) => (start + index) & 0xff);
}

function proofNode(value) {
  return {
    hash: sequentialBytes(value),
    isRightSibling: value.isRightSibling,
  };
}

const vectorInput = SYNTHETIC_VECTOR.input;
const GOLDEN_RESPONSE = {
  summary: {
    fixtureId: Number(vectorInput.fixtureId),
    updateStats: {
      updateCount: vectorInput.updateCount,
      minTimestamp: vectorInput.timestampMs,
      maxTimestamp: vectorInput.maxTimestampMs,
    },
    eventStatsSubTreeRoot: sequentialBytes(vectorInput.eventStatsSubTreeRoot),
  },
  subTreeProof: vectorInput.subTreeProof.map(proofNode),
  mainTreeProof: vectorInput.mainTreeProof.map(proofNode),
  eventStatRoot: sequentialBytes(vectorInput.eventStatRoot),
  statsToProve: vectorInput.stats.map(({ key, value, period }) => ({
    key,
    value,
    period,
  })),
  statProofs: vectorInput.stats.map((stat) => stat.proof.map(proofNode)),
};

const BUILD_SCRIPT = join(SCRIPT_DIR, "build-sbf.sh");
const ARTIFACTS_DIR = join(REPO_ROOT, "artifacts", "local");
const VEIL_SO_PATH = join(REPO_ROOT, "target", "deploy", "veil_market.so");
const TXLINE_SO_PATH = join(
  REPO_ROOT,
  "target",
  "deploy",
  "txline_test_stub.so",
);
const AUTHORITY_KEYPAIR_PATH = join(
  ARTIFACTS_DIR,
  "surfpool-authority-keypair.json",
);
const ENV_PATH = join(ARTIFACTS_DIR, "surfpool.env");

function usage() {
  console.log(`Usage: node scripts/surfpool-local.mjs [--check]

Starts an offline Surfnet, deploys freshly built Veil and TxLINE-stub SBF
artifacts at their real program addresses, and keeps the RPC alive.

Options:
  --check   Start, deploy, verify both executable accounts, then stop
  --help    Show this help`);
}

function parseArgs(args) {
  const unknown = args.filter((arg) => arg !== "--check" && arg !== "--help");
  if (unknown.length > 0) {
    throw new Error(`unknown argument: ${unknown[0]}`);
  }
  return {
    check: args.includes("--check"),
    help: args.includes("--help"),
  };
}

function buildPrograms() {
  const result = spawnSync("bash", [BUILD_SCRIPT], {
    cwd: REPO_ROOT,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `SBF build failed with exit code ${result.status ?? "unknown"}`,
    );
  }
}

async function rpcRequest(rpcUrl, method, params) {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) {
    throw new Error(`${method} RPC failed with HTTP ${response.status}`);
  }
  const payload = await response.json();
  if (payload.error) {
    throw new Error(`${method} RPC failed: ${JSON.stringify(payload.error)}`);
  }
  return payload.result;
}

async function assertExecutable(rpcUrl, label, programId) {
  const result = await rpcRequest(rpcUrl, "getAccountInfo", [
    programId,
    {
      commitment: "processed",
      dataSlice: { offset: 0, length: 0 },
      encoding: "base64",
    },
  ]);
  if (!result?.value) {
    throw new Error(`${label} was not deployed at ${programId}`);
  }
  if (result.value.executable !== true) {
    throw new Error(`${label} account at ${programId} is not executable`);
  }
}

function seedDailyRoot(surfnet) {
  surfnet.setAccount(
    TXLINE_DAILY_ROOT,
    1_000_000,
    Uint8Array.of(1),
    TXLINE_PROGRAM_ID,
  );
}

async function assertDailyRoot(rpcUrl) {
  const result = await rpcRequest(rpcUrl, "getAccountInfo", [
    TXLINE_DAILY_ROOT,
    {
      commitment: "processed",
      dataSlice: { offset: 0, length: 1 },
      encoding: "base64",
    },
  ]);
  const account = result?.value;
  if (!account)
    throw new Error(`TxLINE daily root was not seeded at ${TXLINE_DAILY_ROOT}`);
  if (account.owner !== TXLINE_PROGRAM_ID || account.executable !== false) {
    throw new Error(
      "TxLINE daily root has the wrong owner or executable state",
    );
  }
  const encoded = Array.isArray(account.data) ? account.data[0] : undefined;
  if (typeof encoded !== "string" || Buffer.from(encoded, "base64")[0] !== 1) {
    throw new Error(
      "TxLINE daily root does not contain the success fixture byte",
    );
  }
}

function sendJson(response, status, value) {
  const body = Buffer.from(JSON.stringify(value));
  response.writeHead(status, {
    "cache-control": "no-store",
    "content-length": body.length,
    "content-type": "application/json",
  });
  response.end(body);
}

function handleTxlineFixture(request, response) {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (
    request.method !== "GET" ||
    url.pathname !== "/api/scores/stat-validation"
  ) {
    sendJson(response, 404, { error: "fixture route not found" });
    return;
  }
  if (
    url.searchParams.get("fixtureId") !== TXLINE_FIXTURE_ID ||
    url.searchParams.get("seq") !== TXLINE_SEQUENCE ||
    url.searchParams.get("statKeys") !== "1,2" ||
    [...url.searchParams.keys()].length !== 3
  ) {
    sendJson(response, 400, { error: "unexpected fixture query" });
    return;
  }
  if (
    request.headers.authorization !== `Bearer ${TXLINE_GUEST_JWT}` ||
    request.headers["x-api-token"] !== TXLINE_API_TOKEN
  ) {
    sendJson(response, 401, { error: "invalid fixture credentials" });
    return;
  }
  sendJson(response, 200, GOLDEN_RESPONSE);
}

async function startTxlineFixtureServer() {
  const server = createServer(handleTxlineFixture);
  await new Promise((resolveListen, rejectListen) => {
    const onError = (error) => rejectListen(error);
    server.once("error", onError);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", onError);
      resolveListen();
    });
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("TxLINE fixture server did not bind an IPv4 port");
  }
  return { baseUrl: `http://127.0.0.1:${address.port}`, server };
}

async function assertTxlineFixture(baseUrl) {
  const url = new URL("/api/scores/stat-validation", baseUrl);
  url.searchParams.set("fixtureId", TXLINE_FIXTURE_ID);
  url.searchParams.set("seq", TXLINE_SEQUENCE);
  url.searchParams.set("statKeys", "1,2");
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      authorization: `Bearer ${TXLINE_GUEST_JWT}`,
      "x-api-token": TXLINE_API_TOKEN,
    },
  });
  if (!response.ok)
    throw new Error(
      `TxLINE fixture self-check returned HTTP ${response.status}`,
    );
  const body = await response.json();
  if (JSON.stringify(body) !== JSON.stringify(GOLDEN_RESPONSE)) {
    throw new Error(
      "TxLINE fixture response does not match the synthetic golden vector",
    );
  }
}

async function stopTxlineFixtureServer(server) {
  if (!server?.listening) return;
  await new Promise((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", `'"'"'`)}'`;
}

function writeRuntimeFiles(surfnet, txlineBaseUrl) {
  mkdirSync(ARTIFACTS_DIR, { recursive: true });

  const authoritySecret = JSON.stringify(Array.from(surfnet.payerSecretKey));
  writeFileSync(AUTHORITY_KEYPAIR_PATH, `${authoritySecret}\n`, {
    mode: 0o600,
  });
  chmodSync(AUTHORITY_KEYPAIR_PATH, 0o600);

  const values = {
    VEIL_NETWORK: "surfpool",
    SOLANA_RPC_URL: surfnet.rpcUrl,
    NEXT_PUBLIC_SOLANA_RPC_URL: surfnet.rpcUrl,
    TXLINE_BASE_URL: txlineBaseUrl,
    TXLINE_GUEST_JWT,
    TXLINE_API_TOKEN,
    TXLINE_REPLAY_FIXTURE_ID: TXLINE_FIXTURE_ID,
    TXLINE_REPLAY_SEQUENCE: TXLINE_SEQUENCE,
    TXLINE_REPLAY_PROOF_TIMESTAMP_MS: TXLINE_PROOF_TIMESTAMP_MS,
    TXLINE_PARTICIPANT_1: "Northstar FC",
    TXLINE_PARTICIPANT_2: "Meridian FC",
    VEIL_SURFPOOL_WS_URL: surfnet.wsUrl,
    VEIL_SURFPOOL_PAYER: surfnet.payer,
    VEIL_SURFPOOL_KEYPAIR: AUTHORITY_KEYPAIR_PATH,
    VEIL_DEMO_AUTHORITY_SECRET: authoritySecret,
    VEIL_SESSION_HMAC_SECRET,
    VEIL_FIXED_STAKE_LAMPORTS: "10000000",
    VEIL_DEMO_FUNDING_LAMPORTS: "30000000",
    VEIL_DEMO_BALANCE_CAP_LAMPORTS: "100000000",
    VEIL_DEMO_AUTHORITY_RESERVE_LAMPORTS: "100000000",
    VEIL_DEMO_TRANSACTION_FEE_ALLOWANCE_LAMPORTS: "20000",
    VEIL_COMMIT_WINDOW_SECONDS: "30",
    VEIL_RESOLUTION_WINDOW_SECONDS: "180",
    VEIL_REVEAL_DURATION_SECONDS: "15",
    VEIL_SETTLEMENT_DURATION_SECONDS: "120",
    VEIL_PROGRAM_ID,
    TXLINE_PROGRAM_ID,
  };
  const envFile = Object.entries(values)
    .map(([key, value]) => `export ${key}=${shellQuote(value)}`)
    .join("\n");
  writeFileSync(ENV_PATH, `${envFile}\n`, { mode: 0o600 });
  chmodSync(ENV_PATH, 0o600);
}

function printReady(surfnet, txlineBaseUrl, check) {
  console.log("\nSurfpool local runtime ready");
  console.log(`  RPC:          ${surfnet.rpcUrl}`);
  console.log(`  WebSocket:    ${surfnet.wsUrl}`);
  console.log(`  Payer:        ${surfnet.payer}`);
  console.log(`  Veil:         ${VEIL_PROGRAM_ID}`);
  console.log(`  TxLINE stub:  ${TXLINE_PROGRAM_ID}`);
  console.log(`  Daily root:   ${TXLINE_DAILY_ROOT}`);
  console.log(`  TxLINE HTTP:  ${txlineBaseUrl}`);
  if (!check) {
    console.log(`  Environment:  source ${relative(REPO_ROOT, ENV_PATH)}`);
    console.log("\nPress Ctrl-C to stop Surfpool.");
  }
}

function waitForShutdownSignal() {
  return new Promise((resolveSignal) => {
    // Surfpool's native RPC threads do not hold Node's event loop open.
    const keepAlive = setInterval(() => {}, 60_000);
    const finish = (signal) => {
      clearInterval(keepAlive);
      resolveSignal(signal);
    };
    process.once("SIGINT", () => finish("SIGINT"));
    process.once("SIGTERM", () => finish("SIGTERM"));
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }

  let Surfnet;
  try {
    ({ Surfnet } = await import("@solana/surfpool"));
  } catch (error) {
    throw new Error(
      "@solana/surfpool is not installed; install the pinned 1.4.0 SDK dependency first",
      { cause: error },
    );
  }

  buildPrograms();

  const localAuthority = Surfnet.newKeypair();
  const surfnet = Surfnet.startWithConfig({
    offline: true,
    blockProductionMode: "clock",
    slotTimeMs: 400,
    payerSecretKey: localAuthority.secretKey,
  });

  let txlineFixture;
  let stopPromise;
  const stop = () => {
    if (stopPromise) return stopPromise;
    stopPromise = (async () => {
      try {
        await stopTxlineFixtureServer(txlineFixture?.server);
      } finally {
        surfnet.stop();
      }
    })();
    return stopPromise;
  };

  try {
    if (surfnet.payer !== localAuthority.publicKey) {
      throw new Error(
        "Surfpool did not use the generated local authority keypair",
      );
    }

    const deployedVeilId = surfnet.deploy({
      programId: VEIL_PROGRAM_ID,
      soPath: VEIL_SO_PATH,
    });
    const deployedTxlineId = surfnet.deploy({
      programId: TXLINE_PROGRAM_ID,
      soPath: TXLINE_SO_PATH,
    });
    if (
      deployedVeilId !== VEIL_PROGRAM_ID ||
      deployedTxlineId !== TXLINE_PROGRAM_ID
    ) {
      throw new Error(
        "Surfpool returned an unexpected program address after deployment",
      );
    }

    await assertExecutable(surfnet.rpcUrl, "Veil", VEIL_PROGRAM_ID);
    await assertExecutable(surfnet.rpcUrl, "TxLINE stub", TXLINE_PROGRAM_ID);

    seedDailyRoot(surfnet);
    await assertDailyRoot(surfnet.rpcUrl);
    txlineFixture = await startTxlineFixtureServer();
    await assertTxlineFixture(txlineFixture.baseUrl);

    if (!options.check) writeRuntimeFiles(surfnet, txlineFixture.baseUrl);
    printReady(surfnet, txlineFixture.baseUrl, options.check);

    if (options.check) {
      console.log("Surfpool deployment check passed.");
      return;
    }

    const signal = await waitForShutdownSignal();
    console.log(`\nReceived ${signal}; stopping Surfpool...`);
    process.exitCode = signal === "SIGINT" ? 130 : 143;
  } finally {
    await stop();
  }
}

main().catch((error) => {
  console.error(`error: ${error.message}`);
  if (error.cause instanceof Error)
    console.error(`cause: ${error.cause.message}`);
  process.exitCode = 1;
});
