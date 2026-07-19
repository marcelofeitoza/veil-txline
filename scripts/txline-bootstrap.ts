#!/usr/bin/env node

import { fileURLToPath } from "node:url";

import {
  TXLINE_BOOTSTRAP_CONFIRMATION,
  parseTxlineBootstrapInvocation,
} from "../apps/api/src/txline-bootstrap-config";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

function usage(): void {
  console.log(`Usage:
  VEIL_NETWORK=devnet SOLANA_RPC_URL=<https-devnet-rpc> \\
    TXLINE_SUBSCRIBER_KEYPAIR=.keys/veil-txline-subscriber-keypair.json \\
    pnpm txline:bootstrap -- ${TXLINE_BOOTSTRAP_CONFIRMATION}

The guarded command subscribes service level 1 for four weeks, then activates
server credentials. Set TXLINE_SUBSCRIPTION_SIGNATURE to retry activation for an
already confirmed subscription without sending a second subscribe transaction.`);
}

async function main(): Promise<void> {
  if (process.argv.slice(2).includes("--help")) {
    usage();
    return;
  }
  const invocation = parseTxlineBootstrapInvocation(
    process.argv.slice(2),
    process.env,
  );
  const { runTxlineBootstrap } =
    await import("../apps/api/src/txline-bootstrap");
  const result = await runTxlineBootstrap({
    repoRoot: REPO_ROOT,
    invocation,
    source: process.env,
  });
  console.log("TxLINE devnet free-tier activation passed.");
  console.log(`  Subscriber:  ${result.subscriber}`);
  console.log(`  Subscribe:   ${result.subscriptionSignature}`);
  console.log(`  Credentials: ${result.credentialsPath}`);
  console.log(`  Evidence:    ${result.evidencePath}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "unknown failure";
  console.error(`error: ${message}`);
  process.exitCode = 1;
});
