# Veil MVP and Release Plan

Submission deadline: July 19, 2026 at 23:59 UTC.

Veil is implemented as a new standalone repository. This plan distinguishes
completed local and real-TxLINE devnet evidence from the public-hosting and
submission artifacts still required.

## Definition of done

A judge can open the deployed app without buying a token, subscription, wallet,
or software and:

1. create a fresh funded test identity and historical-replay market;
2. commit a hidden binary pick with one fixed devnet stake;
3. save/export the recipient-bound ticket;
4. see the deployment's configured proof selection tied to a recorded real
   finalized TxLINE source record;
5. resolve through Veil and the real TxLINE devnet program;
6. inspect the proof-bound score receipt and the API-only metadata disclosure;
7. reveal a winning opening after resolution;
8. finalize after the reveal deadline, starting a fresh full claim window;
9. claim once, with duplicate-claim rejection retained as automated test
   evidence; and
10. inspect the relevant Solana devnet transactions.

The public materials must state exactly what is private, distinguish historical
replay from a live privacy claim, and distinguish the local ABI stub from real
TxLINE validation.

## Current implementation status

### Complete in the repository

- [x] Independent Git and pnpm/Cargo workspace with isolation checks.
- [x] One binary market and one fixed test-SOL stake.
- [x] Fresh Pinocchio 0.11.2 program with no Anchor dependency or IDL.
- [x] Market, Vault, and funder-bound Position PDAs.
- [x] SHA-256 ticket commitment binding program, market, outcome, stake,
      recipient, funder, and nonce.
- [x] `initialize_market`, `commit_position`, `resolve_market`,
      `reveal_winner`, `finalize_settlement`, `claim`, `cancel_market`, `refund`,
      and `sweep`.
- [x] Raw TxLINE `validate_stat_v2` CPI construction and exact `[1]`
      return-data enforcement.
- [x] On-chain score/winner derivation from ordered score keys `1` and `2` at
      period `100`.
- [x] Equal-share payout snapshot, one-time claims/refunds, and tracked
      remainder accounting.
- [x] Hand-written `@solana/kit` TypeScript ABI/client and cross-language
      vectors.
- [x] Server-only TxLINE client, strict response schema, proof encoder,
      root-owner check, transaction simulation, and confirmation handling.
- [x] Next.js judge experience with a browser-local identity and ticket store,
      same-origin API routes, countdown-driven primary action, proof receipt, and
      explicit privacy limitations.
- [x] Network-aware UI language that labels Surfpool data/CPI as a synthetic ABI
      fixture and reserves real-TxLINE validation language for devnet.
- [x] Stateful compiled-SBF lifecycle tests against a strict test-only TxLINE
      ABI double.
- [x] Offline Surfpool harness with exact-address program deployment, a seeded
      daily root, a strict synthetic TxLINE HTTP fixture, dynamic ports, and a
      generated runtime environment.
- [x] SDK-owned Surfpool RPC lifecycle with deterministic time travel from
      initialize through claim.
- [x] Solana devnet deployment script with explicit confirmation, genesis-hash
      check, standalone key ownership, and program-ID assertion.
- [x] CI split between package/native quality checks and SBF/Surfpool checks.

### Required external release evidence

- [x] Complete TxLINE free-tier subscription and activation with a fresh funded
      devnet keeper.
- [x] Select an actual `game_finalised` fixture record with a non-zero REST
      sequence.
- [x] Fetch a real proof with ordered `statKeys=1,2` and use its exact
      `summary.updateStats.minTimestamp` in the successful resolution.
- [x] Add the exact proof timestamp, `1783828222499`, to the public release
      evidence.
- [x] Confirm the real raw validation input is 573 bytes with 13 total proof
      nodes, below the 903-byte/23-node limits.
- [x] Confirm the derived daily-root PDA exists on devnet and is accepted
      through the real TxLINE CPI path:
      `FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`.
- [x] Deploy Veil at
      `2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`.
- [x] Simulate and confirm one Veil resolution CPI against the real TxLINE
      program at `6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J`.
- [x] Record transaction byte length, compute units, signature, fixture, root,
      and score pair as release evidence.
- [ ] Configure and deploy the Next.js app with server-only credentials and a
      funded, rate-limited demo authority.
- [x] Run complete winning-claim and unopened-ticket refund paths through a
      browser against the real devnet programs and retain sanitized evidence.
- [ ] Record the demo video, publish the repository, submit API feedback, and
      verify every public link before the deadline.

The real-CPI checkboxes above are evidenced by
[transaction `5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet).
The browser lifecycle is recorded in
[`docs/submission/DEVNET_EVIDENCE.md`](docs/submission/DEVNET_EVIDENCE.md).
Passing the offline stub alone would not complete either gate.

## Implemented protocol

### Commitment

The browser generates a cryptographically random 32-byte nonce and computes:

```text
ticket_commitment = SHA256(
  "VEIL_TICKET_V1\0\0",
  program_id,
  market,
  outcome,
  fixed_stake,
  recipient,
  funder,
  nonce
)
```

Only the commitment and public funding metadata enter the Position before
reveal. The outcome and nonce remain in IndexedDB/a user-exported ticket.

### Resolution

The server fetches a configured TxLINE proof using a real non-zero REST
sequence. The release operator is responsible for selecting that sequence from
a recorded `game_finalised` source record; the current resolver does not fetch
or authenticate action/status independently. It does not pass a trusted winner.
Veil parses the two proof-bound score leaves, verifies
fixture/timestamp/period/root constraints, constructs the binary score
predicate, calls TxLINE, requires exact success return data, and derives
`winning_outcome = score_0 > score_1`.

The server labels `seq`, `action = game_finalised`, and `statusId = 100` as
API-selected metadata. Those fields are absent from TxLINE's V2 on-chain input
and are not presented as cryptographically proven.

### Packet and compute bound

The raw two-stat V2 input is:

```text
144 fixed bytes + 33 bytes * N total proof nodes
```

Veil caps that input at **903 bytes**, which means **N <= 23** across the
subtree, main-tree, and two stat proofs. The resolver prepends a 1,400,000-CU
limit as server policy. The current one-signer legacy transaction is
`456 + 33 * N` bytes: 23 nodes produce a 1,215-byte transaction and 24 would
produce 1,248 bytes. The TypeScript encoder rejects the latter before
transaction assembly, and the API independently checks the final serialized
transaction size before simulation. The on-chain program enforces the input
cap; it does not require the CU instruction.

The selected real proof must fit this bound. Address lookup tables or a changed
wire format are post-MVP work; the release may not silently weaken the guard.

### Reveal, finalization, claim, and refund

- Only the committed recipient can reveal, and only the resolved winning
  opening is accepted.
- An eligible winner who does not reveal before the reveal deadline is excluded
  from the payout denominator.
- `finalize_settlement` is permissionless at or after the reveal deadline. It
  snapshots `payout_per_winner = total_locked / revealed_winners`, or opens
  refunds when no winner revealed.
- **The settlement deadline begins at actual finalization:**
  `settlement_deadline = finalize_clock + settlement_duration`. The
  `finalize_clock` term describes the on-chain Clock read in that transaction;
  it is not a separate account field. Resolution and the nominal reveal
  deadline do not start or shorten this window.
- An unresolved market can be cancelled at or after `resolution_deadline`; its
  full refund window begins at the actual cancellation time.
- Claims/refunds are allowed only while `now < settlement_deadline` and mutate
  the Position before transferring lamports.
- Sweep is allowed only after a prior finalization/cancellation has put the
  market in `Claims` or `Refunds` **and** `now >= settlement_deadline`. It sends
  only the tracked remainder to the immutable sweep recipient, excludes rent
  and unsolicited donations, records the amount, and marks the market Closed.

## Release sequence

### 1. Reproduce the repository

Public-checkout commands:

```sh
pnpm install --frozen-lockfile
pnpm isolation
cargo fmt --all -- --check
cargo check --workspace --all-targets
cargo test --workspace --lib
pnpm format:check
pnpm lint
pnpm check
pnpm build
pnpm sbf:test
pnpm surfpool:check
pnpm surfpool:e2e
```

Maintainers who also possess the ignored fixed-address program keypair run the
same release pipeline, including the program-ID possession check, with:

```sh
pnpm verify
```

Do not proceed if isolation, program-ID, SBF, lifecycle, packet-bound, or
Surfpool checks fail.

### 2. Exercise the complete offline UI

Terminal 1:

```sh
pnpm surfpool
```

Terminal 2:

```sh
source artifacts/local/surfpool.env
pnpm dev
```

Complete success, losing-choice/no-reveal, zero-winner refund, and unresolved
timeout/refund paths. This is deterministic synthetic fixture acceptance only.

### 3. Deploy Veil to devnet

With the project-owned Veil program keypair and a fresh funded deployer under
`.keys/`:

```sh
VEIL_DEPLOYER_KEYPAIR=.keys/veil-deployer-keypair.json \
  bash scripts/deploy-devnet.sh --confirm-devnet
```

The script verifies Solana devnet's genesis hash and deploys only Veil. It must
never deploy the test stub to devnet.

### 4. Run the real TxLINE proof/CPI smoke

Completed evidence:

```text
resolve signature:  5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq
slot:               477258047
fixture / score:    18222446 / 3-1
daily root:         FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH
proof nodes / input: 13 / 573 bytes
transaction / CU:   885 bytes / 219455
Veil SHA-256:       6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba
TxLINE SHA-256:     a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562
```

Confirmed logs show TxLINE invoke/success followed by Veil success. The
instructions below remain the reproducible procedure for another selected
fixture; they are no longer an uncompleted compatibility gate.

Configure the real TxLINE host and server-only credentials, real fixture,
sequence, proof timestamp, and funded keeper. Start the web/API against devnet,
create a fresh replay market, commit before its deadline, then resolve after the
deadline. Save:

- the raw proof byte count and total proof-node count;
- the daily-root address and owner;
- the simulated compute units and complete transaction byte count;
- the confirmed resolve signature and logs; and
- the resulting Veil Market receipt.

Any result from the local test stub is invalid as evidence for this step.

### 5. Hosted judge acceptance

The same lifecycle has completed through a local browser against devnet. This
step remains open until it is repeated from the public deployment.

- Open the deployment in a clean browser with no wallet extension.
- Create a fresh demo session and verify capped server funding.
- Commit quickly enough for the configured window.
- Resolve through real TxLINE, reveal the winner, wait for reveal expiry,
  finalize, and claim within the newly started settlement window.
- Retain the automated exact-error test proving that a duplicate claim fails;
  the current primary-action UI intentionally ends after a successful claim.
- Verify Explorer links and the receipt's proof-bound/API-metadata distinction.
- Inspect the client bundle, server logs, and error bodies for JWT, API token,
  keeper secret, HMAC secret, and raw key bytes.

## Acceptance tests

### Privacy and ticket integrity

- [x] Outcome and nonce are absent from a committed Position.
- [x] Program, market, stake, recipient, and funder substitutions invalidate the
      commitment.
- [x] A copied reveal cannot redirect payout because the recipient is committed
      and signs.
- [x] A losing ticket cannot register as a winner.
- [x] Duplicate reveal, claim, and refund paths fail.

### TxLINE boundary

- [x] Wrong fixture, timestamp, score order, key, period, root owner/address,
      return program, false return, missing return, and malformed return fail in
      local tests.
- [x] Hashes must decode to exactly 32 bytes and proof booleans must be
      canonical.
- [x] 23 total nodes / 903 bytes pass encoding; 24 total nodes fail before
      transaction assembly.
- [x] The same policies pass a real supported TxLINE proof and real CPI on
      devnet.

### Timing and money

- [x] Commit, resolve, reveal, claim/refund, and sweep boundaries are enforced
      by the on-chain clock.
- [x] Settlement deadline is zero before finalization/cancellation and becomes
      `actual transition time + settlement_duration`.
- [x] A late finalization still opens the full claim/refund window.
- [x] Tracked accounting cannot overdraw the Vault.
- [x] Floor-division dust is bounded and remains tracked until sweep.
- [x] Rent and unsolicited donations do not inflate payouts or tracked sweep.
- [x] Cancellation and zero-winner refunds return one fixed stake without a
      ticket opening.

### Service boundary

- [x] TxLINE credentials and keeper/HMAC secrets are server-only.
- [x] Public failures redact their internal causes.
- [x] Demo-session request shape and size are bounded and deterministic retries
      are idempotent.
- [x] Demo-session funding requires recipient ownership, is serialized per
      application instance, accounts for rent/fee allowance/reserve, and has
      conservative same-origin per-IP/global devnet limits.
- [x] Resolve is restricted to an allowlisted replay-market template.
- [ ] A distributed hosted rate/budget limit, funding balance, and operational
      alerts are configured and observed under judge-like use.

## Deliberate MVP exclusions

- AMM, order book, variable stakes, or multiple fixtures.
- Mainnet or real-value wagering.
- Wallet anonymity or deposit-to-position unlinkability.
- Shielded notes, Merkle membership circuits, proving keys, or a custom ZK
  layer.
- Mobile, cross-chain, or production keeper infrastructure.
- Address lookup tables or proof compression to support TxLINE inputs larger
  than the current packet bound.
- Treating REST sequence/action/status metadata as on-chain-proven fields.

## Demo outline

Target: no more than five minutes.

1. **Problem and guarantee:** picks are hidden, wallets are not.
2. **Standalone implementation:** show the Pinocchio-only program and manual
   client; do not imply another product is involved.
3. **Commit:** create the local browser identity, select a side, seal the ticket,
   and show that the Position has no outcome/nonce.
4. **Resolve:** identify the real TxLINE record, proof size/node count, root, and
   confirmed CPI transaction.
5. **Receipt:** separate proof-bound fixture/timestamp/scores/root from
   API-selected sequence/action/status.
6. **Reveal and finalize:** reveal the winning ticket, then emphasize that the
   full settlement window starts at the actual finalization transaction.
7. **Claim and rejection:** claim once and show duplicate rejection.
8. **Limits:** historical result was already known; losing picks can remain
   unopened, but wallet/stake/timing are public.

## Submission checklist

- [ ] Human participant/team eligibility and Superteam registration confirmed.
- [ ] The public-checkout command sequence passes from a clean checkout.
- [ ] Maintainer `pnpm verify` passes with the ignored project-owned program
      keypair present.
- [ ] Public repository contains no key, JWT, API token, licensed raw dataset,
      local environment, or generated local artifact.
- [x] Real devnet TxLINE CPI and full lifecycle evidence is linked.
- [ ] Hosted app works from a clean browser without purchase or third-party
      account creation.
- [ ] Demo video is at most five minutes and does not present the stub as real
      validation.
- [ ] README, architecture, privacy limits, API feedback, attribution, and
      licence review are complete.
- [ ] No tournament-owner marks, logos, or implied affiliation are used.
- [ ] Every submitted link is reopened and checked before July 19 at 23:59 UTC.

Exact local and devnet commands are maintained in
[docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).
