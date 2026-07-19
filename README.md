# Veil

Veil is a standalone Solana devnet prediction pool with hidden picks and
TxLINE-proof settlement. A player commits a SHA-256 digest before resolution,
TxLINE validates the final score through CPI, and only a winning player needs
to reveal the ticket opening.

The implemented build includes a Pinocchio program, a hand-written TypeScript
client, a server-only TxLINE resolver, a Next.js judge experience, stateful SBF
tests, and an offline Surfpool demo. The offline demo is the default development
path. Real TxLINE compatibility and complete browser-driven claim/refund paths
are confirmed on Solana devnet. The signed-out judge build is live at
[veil-txline.vercel.app](https://veil-txline.vercel.app).

## Standalone project boundary

This repository is the complete project. It has its own Git root, package
workspace, program keys, source, tests, assets, deployment scripts, and product
identity. Its location inside another local directory has no product or code
meaning. It does not import, copy, link, package, deploy, or submit any other
product. It has no relationship with any parent product or repository.

`scripts/check-isolation.sh` enforces the mechanical boundary: this directory
must be the Git root, manifests may not escape it, symlinks are forbidden, and
Anchor dependencies are rejected. See [PROJECT_BOUNDARY.md](PROJECT_BOUNDARY.md).

## What Veil proves—and what it keeps private

The market question is fixed and unambiguous:

> Did TxLINE participant 1 finish with a strictly greater full-game score than
> participant 2?

Outcome `1` means yes. Outcome `0` means no, including a draw.

Before reveal, the selected outcome and 32-byte nonce are absent from on-chain
account state. Solana still exposes the funder, fixed stake, transaction timing,
market, position, and commitment. A winning reveal publishes the choice and
nonce. A losing ticket may remain unopened forever. Veil does not claim wallet
anonymity, hidden stake, deposit-to-position unlinkability, or fully private
settlement.

Historical replay has an additional limit: the result was knowable before the
commit. Replay demonstrates the same commitment and settlement code path, but
it is not evidence of live prediction privacy.

## Implemented flow

1. The browser creates a non-extractable throwaway signing identity in
   IndexedDB.
2. The server creates a deterministic historical-replay market and funds that
   identity with test SOL.
3. The browser generates a nonce, stores the ticket locally, and commits only
   the ticket's domain-separated SHA-256 digest.
4. After the commit deadline, the server requests the allowlisted TxLINE proof
   with `fixtureId`, a non-zero REST `seq`, and ordered `statKeys=1,2`.
5. The resolver adds a 1,400,000-CU limit and sends the bounded proof to Veil.
   Veil checks the proof envelope, derives the daily-root PDA, constructs the
   score predicate, invokes TxLINE `validate_stat_v2`, and requires exact return
   data `[1]` from the TxLINE program.
6. Veil derives the winner on-chain as `score_0 > score_1` and starts the reveal
   window.
7. A winning recipient reveals and signs. After the reveal deadline, anyone can
   finalize equal-share settlement.
8. **The settlement deadline starts at actual finalization**, not at resolution
   or the nominal reveal deadline. The program derives it from
   the on-chain Clock read by `finalize_settlement`, plus
   `settlement_duration`. A timed-out unresolved market similarly gets a full
   refund window beginning when `cancel_market` is executed.
9. Winners claim once, or funders refund once when the market enters refunds.
   At or after the resulting settlement deadline, anyone may sweep only the
   tracked remainder to the immutable sweep recipient and close the market.

## Default development path: offline Surfpool

Prerequisites are Node.js 24 or newer, pnpm 10.15.1, Rust 1.89.0, and an Anza
Solana CLI installation that provides `cargo build-sbf`. The repository pins
`@solana/surfpool` 1.4.0, so the standard workflow does not require a separately
installed Surfpool CLI.

Install dependencies and run the non-interactive deployment check:

```sh
pnpm install --frozen-lockfile
pnpm surfpool:check
pnpm surfpool:e2e
```

For the complete browser flow, keep two terminals open.

Terminal 1:

```sh
pnpm surfpool
```

This builds fresh SBF artifacts, starts an offline Surfnet on dynamic ports,
deploys Veil and the test-only TxLINE ABI stub at their exact addresses, seeds a
synthetic daily root, starts a strict local TxLINE HTTP fixture, and writes the
runtime environment to `artifacts/local/surfpool.env`.

Terminal 2, after Terminal 1 prints `Surfpool local runtime ready`:

```sh
source artifacts/local/surfpool.env
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000), choose **Start private
replay**, and follow the single primary action. The local profile uses a
30-second commit window, a 15-second reveal window, and a 120-second settlement
window. Stop the runtime with Ctrl-C in Terminal 1.

The generated environment contains a temporary local keypair and is ignored by
Git. Always source the file generated by the current process; Surfpool chooses
dynamic RPC and WebSocket ports.

Full instructions, prerequisites, checks, and the real-devnet gate are in
[docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).

## Synthetic local validation is not real TxLINE validation

The local harness intentionally has two synthetic components:

- an HTTP server that returns the repository's deterministic V2 golden vector;
- `txline_test_stub`, deployed locally at the real TxLINE devnet address, which
  strictly parses Veil's V2 CPI envelope and predicate and returns the response
  selected by the seeded root byte.

The stub is an ABI double. It does **not** verify TxLINE Merkle membership, fetch
TxLINE data, reproduce the TxLINE program, or establish compatibility with the
live upstream deployment. It is never deployed to devnet.

The upstream compatibility gate used all of the following together:

- a real `game_finalised` record and proof from the TxLINE devnet API;
- the real TxLINE-owned `daily_scores_roots` PDA;
- the real TxLINE program at
  `6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J`;
- Veil deployed to Solana devnet; and
- a successful simulated and confirmed resolve transaction through the real
  CPI path.

That gate passed in
[transaction `5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet),
confirmed at slot `477258047`. TxLINE validated fixture `18222446` at score
`3–1` against daily root
[`FtnZq4...192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet).
The complete transaction was 885 bytes and consumed 219455 CU. Its canonical
layout implies 13 proof nodes and a 573-byte validation input. Logs show TxLINE
invoke/success followed by Veil success. The dumped binaries were:

```text
Veil SHA-256:   6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba
TxLINE SHA-256: a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562
```

That transaction proves the packet-bounded real resolution path. A separate
browser-driven devnet run completed commit → real TxLINE resolve → winning
reveal → finalization → claim, ending with one paid winner and a claimed
Position. Another run finalized with zero revealed winners and refunded a
Position whose recipient and outcome remained unset. The complete finalized
signatures and account states are in
[docs/submission/DEVNET_EVIDENCE.md](docs/submission/DEVNET_EVIDENCE.md).

The public Vercel build has also completed a finalized same-market winning flow
from a clean browser. The hosted Market, Position, and five transaction links
are recorded separately from the local and pooled proofs in
[docs/submission/DEVNET_EVIDENCE.md](docs/submission/DEVNET_EVIDENCE.md).
Surfpool results remain synthetic lifecycle evidence and are labelled as such.

## Transaction-size boundary

Veil accepts at most **903 bytes** of raw TxLINE `StatValidationInput`. For the
two-stat V2 shape:

```text
validation_input_bytes = 144 + 33 * N
```

`N` is the total number of proof nodes across `subTreeProof`, `mainTreeProof`,
and both stat proofs. With the compute-budget instruction added by the server
resolver, Solana's 1,232-byte packet limit permits **N <= 23**: 23 nodes produce
903 input bytes and a 1,215-byte transaction; 24 nodes would produce 936 input
bytes and a 1,248-byte transaction. The API rejects that case before assembly
and also checks the complete serialized transaction before simulation and
submission. The on-chain program enforces the 903-byte input cap; it does not
require callers to include a compute-budget instruction.

The selected real proof passed this limit at 13 nodes, 573 input bytes, and an
885-byte transaction. Do not remove the guard to accommodate a larger proof.

## Components

| Path                          | Implemented responsibility                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| `programs/veil_market`        | Pinocchio 0.11.2 program and manual ABI                                                                 |
| `programs/txline_test_stub`   | Local-only TxLINE V2 ABI double; not a proof verifier                                                   |
| `packages/client`             | Hand-written `@solana/kit` codecs, PDAs, tickets, and instructions                                      |
| `apps/api`                    | Server-only environment, market reads, strict TxLINE client, proof preparation, and keeper transactions |
| `apps/web`                    | Next.js 16 judge flow, local identity/ticket storage, same-origin API routes, and settlement receipt    |
| `scripts/surfpool-local.mjs`  | Offline Surfpool runtime, exact-ID deployment, seeded root, HTTP fixture, and generated environment     |
| `scripts/txline-bootstrap.ts` | Guarded Anchor-free free-tier subscription and server credential activation on devnet                   |
| `scripts/devnet-smoke.ts`     | Guarded real-program resolution and secret-free release-evidence capture on devnet                      |
| `programs/veil_market/tests`  | Stateful LiteSVM lifecycle and failure-path tests over compiled SBF                                     |
| `tests/surfpool-lifecycle.ts` | SDK-owned offline initialize-to-claim lifecycle with deterministic time travel                          |
| `tests/vectors`               | Cross-language synthetic V2 and packet-bound vectors                                                    |
| `spec/ABI.md`                 | Canonical byte and account contract; there is no Anchor IDL                                             |

Veil uses Pinocchio and `pinocchio-system` directly. There is no Anchor program,
Anchor dependency, generated client, or Veil IDL.

## Program addresses

```text
Veil:   2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ
TxLINE: 6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J
System: 11111111111111111111111111111111
```

Surfpool explicitly installs local SBF bytes at the first two addresses. The
devnet deployment script deploys only Veil; it never replaces TxLINE.

## Verification

Maintainers with the ignored project-owned program keypair can run the complete
local release suite from the repository root:

```sh
pnpm verify
```

The suite checks repository isolation and the program ID, Rust formatting,
native tests, TypeScript formatting/lint/type checks/tests/build, fresh SBF
artifacts, stateful SBF lifecycle tests, and exact-address Surfpool deployment.
It also runs the SDK-owned Surfpool initialize → commit → CPI → reveal →
finalize → claim lifecycle. Because the fixed-address keypair is intentionally
absent from a public checkout, `pnpm verify` is a maintainer command. Public
checkouts can run all focused code, SBF, and Surfpool commands documented in
[docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).

## API and TxLINE boundary

The Next deployment exposes only same-origin application routes:

```text
GET  /api/config
POST /api/demo/session
GET  /api/markets/:market?position=:position
POST /api/markets/:market/resolve
```

TxLINE JWT and API-token values remain server-only. The resolver calls:

```text
GET /api/scores/stat-validation?fixtureId=...&seq=...&statKeys=1,2
Authorization: Bearer <guest JWT>
X-Api-Token: <API token>
```

Demo funding requests include a recipient ownership signature over their UUID
request. The server derives exactly one deterministic market per recipient;
changing the UUID cannot create a second market. It funds the recipient only
while its balance is exactly zero, while an idempotent reload of the matching
market adds no funding. Hosted devnet mode requires a same-origin request and
applies conservative per-IP/global limits. Because in-memory counters are
instance-local, the public
judge deployment adds a Vercel WAF fixed-window limit of three session requests
per IP per ten minutes. The disposable authority balance caps total devnet
loss; the configured reserve is only a per-request preflight threshold and is
not atomic across instances. Distributed callers remain an explicit operational
limitation.

The REST sequence selects the HTTP response. TxLINE V2 does not include `seq`,
`action`, or `statusId` in the on-chain payload, so Veil reports those values as
configured API-selection metadata, never as cryptographically proven state. The
current resolver fetches the proof for the configured sequence; it does not
independently fetch or authenticate `action` or `statusId`. The release operator
must select and record a genuine `game_finalised` source record. On-chain Veil
binds fixture, timestamp, the two score leaves, keys `1` and `2`, period `100`,
daily root, predicate success, and the TxLINE return program/data.

## Documentation

- [Architecture](ARCHITECTURE.md)
- [MVP and release plan](MVP_PLAN.md)
- [Local development and devnet gate](docs/LOCAL_DEVELOPMENT.md)
- [Canonical ABI](spec/ABI.md)
- [Security model](SECURITY.md)
- [Project boundary](PROJECT_BOUNDARY.md)
- [Pinned TxLINE notice](vendor/txline/NOTICE.md)

## Official references

- [TxODDS announcement](https://x.com/TXODDSOfficial/status/2069783607468601544)
- [Hackathon landing page](https://superteam.fun/earn/hackathon/world-cup)
- [Prediction Markets and Settlement track](https://superteam.fun/earn/listing/prediction-markets-and-settlement)
- [TxLINE quickstart](https://txline.txodds.com/documentation/quickstart)
- [TxLINE on-chain validation](https://txline.txodds.com/documentation/examples/onchain-validation)
- [TxLINE devnet programs](https://txline.txodds.com/documentation/programs/devnet)
- [Surfpool getting started](https://solana.com/docs/tools/surfpool/toolchain/getting-started)
- [Surfpool CLI](https://solana.com/docs/tools/surfpool/toolchain/cli)
- [Surfpool SDK installation](https://solana.com/docs/tools/surfpool/sdk/installation)
- [Surfpool program deployment](https://solana.com/docs/tools/surfpool/sdk/programs)
- [Surfpool cheatcode RPCs](https://solana.com/docs/tools/surfpool/rpc/cheatcodes)

Veil is devnet-only software using test assets. It is not presented as legal or
production real-money wagering.
