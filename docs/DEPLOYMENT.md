# Runtime and deployment

Surfpool is the default development runtime. Solana devnet is the final
integration and judging environment. The project never deploys its TxLINE test
stub to devnet.

## Prerequisites

- Node.js `24.14.0` or newer
- pnpm `10.15.1`
- Rust `1.89.0`
- Solana CLI / `cargo build-sbf` `3.1.8`
- `@solana/surfpool` `1.4.0` (pinned as a root dev dependency)

Install dependencies and verify the repository boundary:

```sh
pnpm install --frozen-lockfile
pnpm isolation
```

## Local Surfpool loop

Terminal one:

```sh
pnpm surfpool
```

This always rebuilds both SBF programs, starts an offline loopback Surfnet,
deploys Veil and the strict TxLINE ABI stub at their exact program addresses,
seeds the synthetic daily-root account, and starts an authenticated synthetic
TxLINE HTTP fixture. It writes ignored `0600` runtime values to
`artifacts/local/surfpool.env`.

Terminal two:

```sh
source artifacts/local/surfpool.env
pnpm dev
```

The interface labels this environment `SURFPOOL LOCAL` and omits Solana
Explorer links. The fixture uses invented teams, fixture `42`, sequence `77`,
and the synthetic vector in `tests/vectors/`; it is not licensed match data.

Fast non-interactive checks:

```sh
pnpm surfpool:check
pnpm surfpool:e2e
```

The E2E check executes:

```text
initialize → commit → TxLINE CPI → reveal → finalize → claim
```

over Surfpool JSON-RPC using both freshly built SBF artifacts.

## Complete release verification

```sh
pnpm verify
```

This checks isolation, the program key, formatting, lint, TypeScript, native
Rust tests, optimized SBF builds, LiteSVM lifecycle tests, Surfpool deployment,
and the Surfpool RPC lifecycle.

## Devnet keys

Keep both fresh project-owned keys under ignored `.keys/`. The maintainer must
restore the securely held program key that derives the declared address; it is
never committed to the public repository. Generate only the disposable deployer
locally:

```sh
mkdir -p .keys
solana-keygen new --no-bip39-passphrase \
  -o .keys/veil-deployer-keypair.json
chmod 600 .keys/*.json
scripts/assert-program-id.sh
```

The declared Veil address is:

```text
2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ
```

Do not replace the existing program key casually: changing it requires an
intentional ABI/client/spec address migration. Never use the incompatible
auto-generated `target/deploy/veil_market-keypair.json`.

## Final devnet program deployment

Fund only the fresh project deployer with devnet SOL, then run:

```sh
VEIL_DEPLOYER_KEYPAIR=.keys/veil-deployer-keypair.json \
  scripts/deploy-devnet.sh --confirm-devnet
```

The script fails unless:

- the RPC has Solana devnet's exact genesis hash;
- the program key derives the declared Veil address;
- the deployer is under this repository's `.keys/` directory; and
- fresh SBF compilation succeeds.

It deploys only `target/deploy/veil_market.so` and prints `solana program show`
for the resulting address.

## TxLINE free-tier bootstrap

Create a separate disposable devnet subscriber under `.keys/`, set it to mode
`0600`, and fund it with enough devnet SOL for normal fees and rent. Bootstrap
the official free service-level `1` for four weeks without Anchor:

```sh
VEIL_NETWORK=devnet \
SOLANA_RPC_URL=https://api.devnet.solana.com \
TXLINE_SUBSCRIBER_KEYPAIR=.keys/veil-txline-subscriber-keypair.json \
  pnpm txline:bootstrap -- --confirm-devnet-bootstrap
```

The command never prints credential values. It stores them at ignored,
owner-only `artifacts/devnet/txline-credentials.env`; load that file into the
server environment. Keep this subscriber distinct from the deployer and demo
authority. See `docs/LOCAL_DEVELOPMENT.md` for the one-use activation recovery
rule.

## Hosted app configuration

Copy `.env.example` into the hosting provider's secret manager. For devnet set:

```text
VEIL_NETWORK=devnet
SOLANA_RPC_URL=<server-side devnet RPC>
NEXT_PUBLIC_SOLANA_RPC_URL=<browser-safe devnet RPC>
TXLINE_BASE_URL=https://txline-dev.txodds.com
```

Also configure the server-only TxLINE JWT/API token, allowlisted replay fixture,
sequence and proof timestamp, JSON demo-authority key, and a random HMAC secret.
Never expose a private RPC credential or authority key through a public variable.
Set the demo fee allowance and protected authority reserve deliberately. The
repository's ownership proof and in-memory limits are defense in depth; a public
multi-instance deployment still carries concurrency risk. A production-grade or
longer-lived deployment requires a platform-level distributed rate limit or
single-writer budget reservation plus spend alerts.

Before publishing, verify `/api/config` says `solana-devnet`, the page says
`SOLANA DEVNET`, the program account is executable, a real TxLINE root is owned
by the official program, and a real proof simulation succeeds within the
1,232-byte packet and compute limits.

## Real TxLINE compatibility lane

The local stub proves Veil's parser, account contract, CPI target, return-data
handling, and state transitions. The separate real-program gate passed in
[transaction `5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet),
slot `477258047`: fixture `18222446`, score `3–1`, root
`FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`, 885 transaction bytes, and
219455 CU. Logs show TxLINE invoke/success and Veil success. The deployed binary
SHA-256 values are:

```text
Veil:   6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba
TxLINE: a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562
```

This document contains no JWT, API token, or raw TxLINE API JSON response. The
canonical encoded validation input is intentionally public in the linked
transaction. Record the same public fields again if either binary or the
selected fixture changes.

A browser-driven devnet run using the same fixture subsequently completed
commit, real TxLINE resolution, winning reveal, finalization, and claim. A
separate zero-winner run refunded an unopened Position. See
[`submission/DEVNET_EVIDENCE.md`](submission/DEVNET_EVIDENCE.md). The signed-out
judge build is public at [veil-txline.vercel.app](https://veil-txline.vercel.app).

With a fresh prepared market and the full server environment loaded, capture
that evidence through the guarded command:

```sh
VEIL_DEVNET_SMOKE_MARKET=<prepared-unresolved-market-address> \
  pnpm devnet:smoke -- --confirm-devnet-smoke
```

The resulting owner-only artifact is ignored by Git; publish only reviewed,
sanitized facts such as those above.

To reproduce the shared-pool economics with two independent ephemeral funders,
opposite commitments, one winning reveal, and a two-stake payout, run:

```sh
pnpm devnet:pooled-proof -- --confirm-devnet-pooled-proof
```

This command loads the project-owned demo authority and TxLINE credentials from
their ignored owner-only defaults, verifies the devnet genesis hash, and writes
only sanitized, public-safe local evidence under `artifacts/devnet/`. It never
persists participant private key material, the losing ticket opening, or the raw
TxLINE API JSON response locally. The winning ticket nonce and canonical encoded
validation input are necessarily published in their on-chain transactions but
are not copied into the evidence artifact.

Official references:

- <https://solana.com/docs/tools/surfpool/toolchain/cli>
- <https://solana.com/docs/tools/surfpool/sdk/overview>
- <https://solana.com/docs/tools/surfpool/sdk/programs>
- <https://solana.com/docs/programs/deploying>
