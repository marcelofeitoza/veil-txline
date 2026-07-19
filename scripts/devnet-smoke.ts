#!/usr/bin/env node

import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEVNET_SMOKE_CONFIRMATION,
  parseDevnetSmokeInvocation,
} from "../apps/api/src/devnet-smoke-config";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

function usage(): void {
  console.log(`Usage:
  VEIL_DEVNET_SMOKE_MARKET=<prepared-market> \\
    pnpm devnet:smoke -- ${DEVNET_SMOKE_CONFIRMATION}

This command fetches a credentialed real TxLINE proof and submits one resolving
transaction to Solana devnet. It never deploys or funds an account.`);
}

async function main(): Promise<void> {
  if (process.argv.slice(2).includes("--help")) {
    usage();
    return;
  }
  const invocation = parseDevnetSmokeInvocation(
    process.argv.slice(2),
    process.env,
  );
  const { runDevnetSmoke } = await import("../apps/api/src/devnet-smoke");
  const evidence = await runDevnetSmoke(invocation.market, process.env);
  const evidencePath = join(
    REPO_ROOT,
    "artifacts",
    "devnet",
    `real-txline-smoke-${evidence.transaction.signature}.json`,
  );
  mkdirSync(dirname(evidencePath), { recursive: true });
  writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, {
    mode: 0o600,
  });
  chmodSync(evidencePath, 0o600);
  console.log("Real TxLINE devnet smoke passed.");
  console.log(`  Signature: ${evidence.transaction.signature}`);
  console.log(`  Evidence:  ${relative(REPO_ROOT, evidencePath)}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "unknown failure";
  console.error(`error: ${message}`);
  process.exitCode = 1;
});
