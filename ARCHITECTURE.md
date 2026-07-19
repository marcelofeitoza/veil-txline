# Veil Architecture

Status: implemented standalone Pinocchio build, July 18, 2026. Offline
Surfpool remains the default integration environment. Real TxLINE validation
and complete browser-driven claim/refund paths are confirmed on Solana devnet;
the signed-out judge build is live at
[veil-txline.vercel.app](https://veil-txline.vercel.app).

## Product boundary

Veil is fully contained by this repository. Its source, packages, tests, keys,
program ID, runtime configuration, deployment scripts, assets, and submission
identity were created for this project. No outside product is a component,
dependency, deployment target, or submission vehicle. The public TxLINE
interface is a pinned and attributed upstream ABI reference.

The supported market asks one binary question:

> Is TxLINE participant 1's final full-game score strictly greater than
> participant 2's?

Outcome `1` means yes. Outcome `0` means no, including a draw. Participant order
must not be silently reinterpreted as home/away or “advances after penalties.”

## Two execution profiles

### Offline Surfpool fixture: default development path

```text
Browser
  |  local non-extractable identity, ticket, commit/reveal/claim signatures
  v
Next.js web + same-origin routes
  |-- @veil/api keeper and account reader
  |-- synthetic TxLINE HTTP response on a dynamic localhost port
  v
Embedded offline Surfnet (@solana/surfpool 1.4.0)
  |-- Veil SBF at 2mxft...sjbqJ
  |-- TxLINE ABI stub at 6pW64...wyP2J
  `-- synthetic daily-root PDA owned by the stub address
```

`scripts/surfpool-local.mjs` builds both SBF programs, starts an offline
in-process Surfnet on dynamic RPC and WebSocket ports, explicitly deploys both
artifacts at their expected addresses, seeds the root, starts the HTTP fixture,
and writes a process-specific environment file. It neither forks devnet nor
contacts TxLINE.

This profile exercises the browser, API, codecs, transaction assembly, compiled
Veil program, raw CPI shape, return-data handling, state transitions, and vault
accounting. Its TxLINE program is an ABI double, not a validator: it parses the
bounded V2 envelope and Veil's predicate, then returns the value selected by the
first root-account byte. It performs no Merkle verification and is never a
substitute for the upstream program.

### Solana devnet: verified compatibility profile

```text
Browser
  v
Deployed Next.js web + server-only keeper
  |-- real TxLINE guest JWT + API token
  |-- GET /api/scores/stat-validation?...&statKeys=1,2
  v
Solana devnet
  |-- Veil program
  |-- real TxLINE program
  `-- real TxLINE-owned daily_scores_roots PDA
```

Only this profile can establish upstream compatibility. It has now passed with
fixture `18222446`, score `3–1`, daily root
`FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`, and confirmed
[transaction `5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet)
at slot `477258047`. The 885-byte transaction consumed 219455 CU and logged
TxLINE invoke/success followed by Veil success. Under the canonical packet
formula, it carried 13 proof nodes and a 573-byte validation input.

The verified deployed binary hashes are:

```text
Veil:   6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba
TxLINE: a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562
```

This proves the real resolution boundary. A separate browser-driven devnet run
completed winning reveal, finalization, and claim, while a zero-winner run
refunded an unopened Position. See
[`docs/submission/DEVNET_EVIDENCE.md`](docs/submission/DEVNET_EVIDENCE.md). These
runs do not establish a public-hosting path.

## Workspace and dependencies

```text
apps/api/                     server-only environment, reads, proof resolver
apps/web/                     Next.js 16 judge experience and route adapters
packages/client/              hand-written @solana/kit ABI and ticket client
programs/veil_market/         Pinocchio 0.11.2 Solana program
programs/txline_test_stub/    local/test-only TxLINE ABI double
scripts/                      isolation, SBF, Surfpool, verification, devnet
spec/ABI.md                   canonical byte/account contract
tests/vectors/                deterministic cross-language/packet vectors
tests/surfpool-lifecycle.ts    SDK-owned offline RPC lifecycle
vendor/txline/                pinned public-interface attribution
```

The program uses `pinocchio` 0.11.2 and `pinocchio-system` 0.6.1 directly. It
does not depend on Anchor. There is no Veil IDL, Anchor workspace, generated
client, or Anchor discriminator. `packages/client` owns checked `Uint8Array`
encoders and decoders over `@solana/kit` 7.0.0.

The canonical addresses are:

```text
Veil:   2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ
TxLINE: 6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J
System: 11111111111111111111111111111111
```

Surfpool deploys arbitrary local SBF bytes at the first two addresses. The
devnet script deploys only Veil and requires the fresh project-owned Veil
program keypair to derive the source constant.

## Browser and application server

The browser creates an Ed25519 signer with Web Crypto and stores the
non-extractable key pair in IndexedDB. Tickets are also stored in IndexedDB and
can be exported as JSON, but the signing key is not included. No wallet
extension is required for the judge replay.

The Next.js app exposes four same-origin routes:

```text
GET  /api/config
POST /api/demo/session
GET  /api/markets/:market?position=:position
POST /api/markets/:market/resolve
```

`POST /api/demo/session` accepts a recipient, UUID request ID, and an Ed25519
ownership signature made by that recipient over a domain-separated request.
The server verifies the signature, derives exactly one idempotent `market_id`
per recipient with an HMAC, creates a historical replay market, and funds the
fresh identity in the same transaction. Changing the request UUID cannot create
a second market for that identity. A new market/funding transaction is allowed
only while the recipient balance is exactly zero; a nonzero recipient cannot
receive new funding. An existing matching market can be reloaded idempotently
without another transfer. Existing markets are accepted only when their
immutable template matches the configured authority, sweep recipient, fixture,
stake, durations, and proof timestamp. Hosted devnet requests additionally
require a same-origin browser request and pass per-IP/global session limits.
Creation is serialized within one application instance; the reserve check
includes the next transfer, live Market/Vault rent, a configured fee allowance,
and the protected remainder.

`POST /api/markets/:market/resolve` accepts an empty body. The server resolves
only allowlisted historical markets whose authority, mode, fixture, stake,
proof timestamp, and sweep recipient match server configuration. JWT, API token,
keeper secret, and session-HMAC secret are server-only and never use a
`NEXT_PUBLIC_` prefix.

The resolver:

1. binds the selected profile to loopback-only Surfpool endpoints or an HTTPS
   devnet RPC plus the allowlisted TxLINE development host, and verifies the
   devnet genesis hash before writes;
2. fetches the exact TxLINE proof URL with both required secret headers;
3. rejects oversized streamed responses and malformed hashes/proof vectors;
4. encodes the manual Borsh `StatValidationInput`;
5. derives the daily-root PDA from `summary.updateStats.minTimestamp`;
6. verifies that the root account exists, is non-executable, and is owned by
   the hardcoded TxLINE program;
7. prepends a 1,400,000-CU compute-budget instruction;
8. checks the serialized legacy transaction against the 1,232-byte packet
   limit;
9. simulates with signature verification before submitting; and
10. waits for confirmed/finalized status and returns size/CU receipt data.

## Commitment and PDAs

The exact commitment is:

```text
SHA256(
  "VEIL_TICKET_V1\0\0"[16] ||
  veil_program_id[32] ||
  market[32] ||
  outcome_u8 ||
  fixed_stake_u64_le ||
  recipient[32] ||
  funder[32] ||
  nonce[32]
)
```

The program, funder, recipient, stake, and market are bound. The recipient must
sign reveal and claim. The position address also includes the funder, preventing
a copied commitment from occupying the intended funder's canonical PDA.

```text
market   = ["market", authority, market_id_u64_le]
vault    = ["vault", market]
position = ["position", market, funder, commitment]
```

The full instruction bytes, account order, state offsets, and enum values are in
[spec/ABI.md](spec/ABI.md).

## Accounts

### Market: 272 bytes

The Market holds immutable configuration, deadlines/durations, live or replay
mode, TxLINE receipt fields, tracked stake totals, revealed-winner count, payout
snapshot, and cumulative paid/refunded/swept amounts. It does not hold the pot.

### Vault: 8 bytes

The separate Veil-owned Vault holds fixed stakes plus its rent reserve.
`total_locked`, rather than the live lamport balance, drives accounting, so an
unsolicited donation cannot increase payouts or the tracked sweep. Claims,
refunds, and sweep use checked direct lamport updates because the Vault is
program-owned.

### Position: 152 bytes

A Position stores the market, commitment, public funder, fixed stake, and state.
The recipient and outcome fields remain zero/unset until a successful winning
reveal. State is `Committed`, `Revealed`, `Claimed`, or `Refunded`.

## Lifecycle and deadline semantics

```text
                                 resolve at R
Open ----------------------------------------------------------> Reveal
 |                                                               |
 | cancel at C >= resolution_deadline                            | finalize at F >= reveal_deadline
 | settlement_deadline = C + settlement_duration                 | settlement_deadline = F + settlement_duration
 v                                                               +---------------------+
Refunds <------------------------------------------------- zero winners              winners
 |                                                                                     |
 | now < deadline: refund                                                              v
 |                                                                         Claims: now < deadline
 |                                                                         claim snapshot once
 +-----------------------------------+---------------------------------------+
                                     |
                                     | now >= settlement_deadline: sweep
                                     v
                                   Closed
```

`settlement_deadline` is initialized to zero. Resolution sets only
`reveal_deadline = resolved_at + reveal_duration`. A later
`finalize_settlement` reads the actual on-chain clock and sets
`settlement_deadline = F + settlement_duration`, where `F` is that transaction's
Clock value rather than a separate stored `finalized_at` field. Late
finalization therefore never shortens the claim/refund window. Timeout
cancellation uses the same rule from the actual cancellation time.

Claims and refunds require `now < settlement_deadline`. Sweep requires a prior
transition into `Claims` or `Refunds` and `now >= settlement_deadline`; it moves
only the tracked remainder, records it, and marks the Market `Closed`. It leaves
Vault rent and untracked donations untouched.

### Instructions

- `initialize_market` creates canonical Market and Vault PDAs, validates future
  commit/resolution deadlines, mode/timestamp coherence, immutable sweep
  recipient, and minimum durations. Live minima are 300 seconds reveal and
  3,600 seconds settlement; historical replay minima are 15 and 60 seconds.
- `commit_position` requires `now < commit_deadline`, creates the canonical
  funder-bound Position, transfers exactly one fixed stake, and increments
  tracked totals atomically.
- `resolve_market` requires `commit_deadline <= now < resolution_deadline`,
  parses the bounded proof, validates the TxLINE boundary, derives the winning
  outcome, and enters `Reveal`.
- `reveal_winner` requires `now < reveal_deadline`, a recipient signature, the
  exact commitment preimage, and the resolved winning outcome.
- `finalize_settlement` is permissionless at or after the reveal deadline. It
  snapshots `total_locked / revealed_winners` and enters `Claims`, or enters
  `Refunds` when no winner revealed. It starts the full settlement window at
  that transaction's clock.
- `claim` transfers the fixed payout snapshot once before the settlement
  deadline.
- `cancel_market` is permissionless only when an unresolved `Open` market has
  reached its resolution deadline. It enters `Refunds` and starts a full refund
  window at cancellation.
- `refund` returns exactly one fixed stake to the stored funder before the
  settlement deadline without opening the ticket.
- `sweep` is permissionless at or after the settlement deadline and only from
  `Claims` or `Refunds`.

## TxLINE CPI boundary

Veil accepts raw Borsh bytes for TxLINE `StatValidationInput`, parses them with
a checked cursor, and forwards those exact bytes. It requires:

- `ts == summary.updateStats.minTimestamp`;
- the configured fixture ID and positive update count;
- non-negative, ordered timestamps;
- exactly two stat leaves, keys `1` then `2`;
- non-negative scores and period `100` on both leaves;
- canonical proof-node booleans and 32-byte hashes;
- the TxLINE-owned daily-root PDA derived from the proof timestamp's epoch day;
  and
- the expected live/replay timestamp policy.

Veil appends its own 18-byte `NDimensionalStrategy` expressing equality of the
two-leaf score delta, invokes TxLINE using discriminator
`[208, 215, 194, 214, 241, 71, 246, 178]`, then immediately requires return
program = TxLINE and return bytes = `[1]`. It derives outcome `1` only when
`score_0 > score_1`.

TxLINE V2 does not contain REST `seq`, `action`, or `statusId`. The deployment
operator configures a sequence selected from a `game_finalised` source record,
and the server fetches its proof. The current resolver does not independently
fetch or authenticate `action` or `statusId`; the receipt reports those values
as configured API-selection metadata. Veil does not call them proof-bound.
On-chain it proves the fields listed above, including period `100`, which is the
available V2 final-score binding.

### Network packet bound

The raw TxLINE input has 144 fixed bytes and 33 bytes per proof node:

```text
input_len = 144 + 33 * N
```

`N` is total nodes across the subtree proof, main-tree proof, and both stat
proofs. `MAX_TXLINE_INPUT_LEN` is 903 bytes, so **N <= 23**. For the current
one-signer legacy resolver, including the server-added compute-budget
instruction:

```text
transaction_len = 456 + 33 * N
N = 23: input 903, transaction 1215 bytes
N = 24: input 936, transaction 1248 bytes (rejected)
```

The program enforces the 903-byte raw-input cap, while the server policy adds
the CU instruction and checks the complete packet. The bound is also enforced
in the TypeScript encoder/instruction builder, local stub, and golden tests.

## Privacy and trust boundaries

- Hidden before reveal: outcome and nonce.
- Always public: funder, recipient relationship once revealed, fixed stake,
  market, position, commitment, deadlines, and transaction metadata.
- Published on a winning reveal: outcome and nonce.
- May remain hidden forever: a losing opening that is never submitted.
- Trusted for service availability and proof selection: the server keeper and
  its TxLINE credentials.
- Not trusted to choose the score or winner: the keeper supplies bytes, while
  Veil binds the proof fields and requires TxLINE's CPI result.
- Upstream assumption: correctness and availability of the real TxLINE devnet
  program, root publishing, REST proof service, and pinned interface.
- Replay assumption: the result is already public and therefore cannot
  demonstrate pre-event secrecy.

## Core invariants

1. Status transitions are one-way; resolution and timeout cancellation exclude
   each other.
2. Every phase boundary uses the on-chain clock.
3. The settlement window begins only when finalization/cancellation actually
   opens claims/refunds.
4. The keeper cannot pass root, score, outcome, fixture, or predicate as
   unvalidated truth.
5. A ticket binds program, market, outcome, stake, recipient, funder, and nonce.
6. Each position reveals and then claims at most once, or refunds at most once.
7. `total_paid + total_refunded + swept_amount <= total_locked`.
8. Vault lamports cover rent plus the tracked remainder before every transfer.
9. Donations cannot inflate payouts or the tracked sweep.
10. Cancellation and zero-winner refunds do not disclose committed outcomes.

## Verification layers

- Native Rust unit tests cover layouts, codecs, commitments, math, PDA seeds,
  proof parsing, and return-data construction.
- `cargo build-sbf` compiles both Pinocchio crates with their explicit
  `bpf-entrypoint` feature.
- LiteSVM lifecycle tests load the fresh SBF artifacts and exercise successful
  settlement, rejection paths, refund paths, deadline boundaries, and tracked
  sweep behavior through the strict TxLINE ABI double.
- TypeScript tests cover manual ABI bytes, cross-language vectors, strict API
  parsing, secret-header handling, public error redaction, and the 23/24-node
  packet boundary.
- `pnpm surfpool:check` starts an offline runtime, deploys both exact program
  IDs, seeds the daily root, self-checks the HTTP fixture, verifies executable
  accounts, and shuts down.
- `pnpm surfpool:e2e` starts a separate SDK-owned offline Surfnet, deploys both
  programs, seeds the root, uses deterministic time travel, and executes
  initialize → commit → TxLINE-stub CPI → reveal → finalize → claim over JSON
  RPC while decoding the resulting accounts.
- The real TxLINE proof/CPI smoke passed at slot `477258047`.
- A browser-driven devnet lifecycle reached `claimed` at slot `477260502`; a
  separate unopened Position reached `refunded` at slot `477258579`.
- Public build `7b325f6636ce` completed a coherent hosted lifecycle through
  claim; its TxLINE resolve finalized at slot `477276201` and its claim at slot
  `477276340`.

Official Surfpool behavior referenced by this design is documented in
[SDK installation](https://solana.com/docs/tools/surfpool/sdk/installation),
[program deployment](https://solana.com/docs/tools/surfpool/sdk/programs), and
[Surfnet cheatcodes](https://solana.com/docs/tools/surfpool/rpc/cheatcodes).
