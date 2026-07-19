# Veil — Submission Draft

Track: **Prediction Markets and Settlement**<br>
Sponsor: **TxODDS / TxLINE**<br>
Submission deadline: **July 19, 2026 at 23:59 UTC**

The real-devnet gate is complete and linked below. This document is copy-ready
only after every remaining `TODO_...` value is replaced and the public host,
demo video, submitted revision, and final release checks are verified. The
deterministic local Surfpool flow alone is not evidence that the upstream
TxLINE program accepted a real proof.

## Submission fields

| Field                                 | Draft value                                                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project                               | Veil                                                                                                                                                          |
| One-line pitch                        | A Solana prediction pool that keeps each pick sealed until TxLINE proves the final score, while a losing opening can remain private forever.                  |
| Track                                 | Prediction Markets and Settlement                                                                                                                             |
| Public app                            | `TODO_PUBLIC_APP_URL`                                                                                                                                         |
| Public repository                     | [github.com/marcelofeitoza/veil-txline](https://github.com/marcelofeitoza/veil-txline)                                                                        |
| Demo video, no more than five minutes | `TODO_DEMO_VIDEO_URL`                                                                                                                                         |
| Human team lead                       | `TODO_TEAM_LEAD_NAME`                                                                                                                                         |
| Team members, maximum three total     | `TODO_TEAM_MEMBER_NAMES`                                                                                                                                      |
| Contact                               | `TODO_CONTACT`                                                                                                                                                |
| Deployed Veil program                 | [`2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet)             |
| Deployment transaction                | [`5jME2f...4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet)    |
| Real TxLINE resolution                | [`5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet)  |
| Successful claim                      | [`4XAkkfGa...pVSWgH`](https://explorer.solana.com/tx/4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH?cluster=devnet) |
| Submitted source revision             | `TODO_GIT_COMMIT_SHA`                                                                                                                                         |

## Verified devnet deployment

| Evidence                  | Verified value                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Program                   | [`2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet)                                                                                    |
| Deployment transaction    | [`5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet) |
| Deployment slot           | [`477254495`](https://explorer.solana.com/block/477254495?cluster=devnet)                                                                                                                                                            |
| ProgramData               | [`Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo`](https://explorer.solana.com/address/Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo?cluster=devnet)                                                                                    |
| Deployed bytecode SHA-256 | `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`                                                                                                                                                                   |

The deployed bytecode was dumped with `solana program dump` and verified byte
for byte against the release artifact. Deployment and real TxLINE compatibility
are separate claims; the next section records the independently confirmed CPI
evidence.

## Verified real TxLINE settlement evidence

| Evidence                                                   | Verified value                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Resolve transaction                                        | [`5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet) |
| Confirmation slot                                          | [`477258047`](https://explorer.solana.com/block/477258047?cluster=devnet)                                                                                                                                                            |
| Fixture / final score                                      | `18222446` / participant 1 `3`, participant 2 `1`                                                                                                                                                                                    |
| Proof timestamp                                            | `1783828222499` ms                                                                                                                                                                                                                   |
| Validated daily root                                       | [`FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet)                                                                                    |
| Complete transaction / confirmed CU                        | `885` bytes / `219455` CU                                                                                                                                                                                                            |
| Proof shape derived from the canonical transaction formula | `13` total proof nodes / `573` raw validation-input bytes                                                                                                                                                                            |
| Logs                                                       | TxLINE invoke → TxLINE success → Veil success                                                                                                                                                                                        |
| Veil deployed binary SHA-256                               | `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`                                                                                                                                                                   |
| TxLINE deployed binary SHA-256                             | `a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562`                                                                                                                                                                   |

The `885`-byte transaction uses Veil's documented one-signer legacy layout:
`456 + 33N`, so `N = 13`; its raw validation input is therefore
`144 + 33N = 573` bytes. Both are comfortably below the enforced limits. Veil
success after TxLINE success also establishes that the program accepted the
expected TxLINE return program/data and recorded the `3–1` result.

This transaction completes the real score-resolution/CPI gate. A separate
same-market browser lifecycle also completed commit, real TxLINE resolution,
winning reveal, finalization, and claim on devnet; its finalized signatures and
the unopened-ticket refund path are recorded in
[`DEVNET_EVIDENCE.md`](DEVNET_EVIDENCE.md). A second guarded run proved the
actual pooled economics with two distinct funders: the only revealed winner
claimed both fixed stakes while the losing Position remained sealed. Public
hosting remains a separate release requirement.

## Short description

Veil is a fixed-stake Solana devnet prediction pool for a simple soccer
question: did participant 1 finish with a strictly greater full-game score than
participant 2?

The browser creates a non-extractable throwaway signer and a random ticket
nonce. It publishes only a domain-separated SHA-256 commitment, so the selected
outcome and nonce are absent from the committed on-chain Position. After the
commit window closes, the server fetches an allowlisted TxLINE score proof. A
new Pinocchio program invokes TxLINE's `validate_stat_v2` instruction, requires
an exact successful return value from the official TxLINE program, and derives
the winner on-chain from the two period-100 score leaves. A winning user reveals
the ticket opening and claims an equal share; a losing opening never needs to
leave the browser. If no winner reveals, fixed-stake refunds open instead.

The judge flow needs no wallet extension, account, token purchase, or paid
service. The server derives one deterministic historical-replay market per
browser identity and funds it with test SOL only when its balance is exactly
zero. The interface exposes the privacy boundary, on-chain state, settlement
receipt, and Explorer links in one guided flow.

## Problem and use case

Many simple on-chain prediction pools publish each user's choice as soon as the
transaction lands. That leaks the pick before settlement and makes the
experience feel less private than a normal sealed ballot. Veil separates public
participation from the choice itself: the wallet, fixed stake, market, timing,
and commitment remain visible, while the pick stays sealed until a winning
reveal needs it.

This prototype targets fan prediction contests and private picks, not
production gambling. It uses only devnet test SOL, is unaudited, and must not
hold real-value stakes.

## How TxLINE powers settlement

TxLINE is the primary result source, not a decorative data feed.

1. The server requests the configured historical proof from:

   ```text
   GET https://txline-dev.txodds.com/api/scores/stat-validation
       ?fixtureId={fixtureId}
       &seq={nonZeroSequence}
       &statKeys=1,2
   Authorization: Bearer {serverOnlyGuestJwt}
   X-Api-Token: {serverOnlyApiToken}
   ```

2. Veil derives the daily-score-root PDA from the proof timestamp and requires
   that account to be owned by TxLINE's devnet program:
   `6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J`.
3. The Veil program passes the bounded V2 payload to TxLINE
   `validate_stat_v2` through CPI and requires return program = TxLINE and
   return bytes = `[1]`.
4. Veil accepts exactly two ordered period-100 score leaves, keys `1` and `2`,
   and derives outcome `1` only when score 1 is strictly greater than score 2.

The receipt separates proof-bound fields—fixture, proof timestamp, two scores,
period, and daily root—from REST selection metadata. TxLINE V2 does not carry
REST `seq`, `action`, or `statusId`, so Veil does not describe those values as
on-chain-proven facts.

### Real integration result

- Fixture: `18222446`
- Final score: participant 1 `3`, participant 2 `1`; derived outcome `1`
- Daily root: `FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`
- Proof shape: `13` nodes and `573` validation-input bytes
- Complete transaction: `885` bytes and `219455` confirmed CU
- Confirmation: slot `477258047`, signature
  `5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq`
- Shared-pool proof:
  [two independently funded Positions](https://explorer.solana.com/address/EqT9xUgd792wcYGQR5EbFbrMUt8RM2GzcgxYCru9ieo6?cluster=devnet),
  one revealed winner, a `20000000`-lamport payout from two `10000000`
  stakes, and one losing Position still committed with its outcome and
  recipient unset

The REST sequence and source-record status remain API-selection metadata; they
are not fields in TxLINE's V2 on-chain proof and are not promoted here as
proof-bound facts.

## Privacy boundary

| State                      | What is hidden                                                 | What remains public                                                                    |
| -------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Committed                  | Outcome and 32-byte nonce                                      | Funder, fixed stake, market, Position, commitment, deadlines, and transaction metadata |
| Winning reveal             | Nothing in the ticket opening; outcome and nonce are published | Recipient, opening, and all prior metadata                                             |
| Losing ticket not revealed | Outcome and nonce may remain local forever                     | Participation and commitment metadata remain public                                    |

Veil does not claim wallet anonymity, hidden stake amounts,
deposit-to-position unlinkability, IP privacy, or fully private settlement. A
historical replay also uses a result that was already knowable, so it
demonstrates the commitment and proof-settlement path rather than live
pre-event secrecy.

## Technical highlights

- Standalone implementation: this repository owns its program, program ID,
  packages, client, application, tests, keys, assets, documentation, deployment,
  and product identity. It imports no private or parent-workspace project.
- New Pinocchio 0.11.2 Solana program with a hand-owned byte ABI and no Anchor
  dependency or generated IDL.
- Browser-local Web Crypto signer and ticket store; signing keys are
  non-extractable and never included in a ticket export.
- Commitment binds the program, market, outcome, fixed stake, recipient,
  funder, and nonce.
- Permissionless finalization, one-time claims/refunds, payout snapshotting,
  and tracked vault accounting that excludes rent and unsolicited donations.
- Finalized two-participant devnet proof with opposite sealed picks, a real
  TxLINE CPI, a two-stake winner payout, and an unopened losing Position.
- Server-only TxLINE credentials, allowlisted replay markets, root-owner
  checks, transaction simulation, confirmation, and packet-size enforcement.
- Deterministic synthetic Surfpool fixture, strict ABI double, native tests,
  compiled-SBF lifecycle tests, and an RPC lifecycle from initialization
  through claim.
- A transaction-safe TxLINE input limit: `144 + 33N` bytes, with at most 23
  total proof nodes for the current one-signer legacy transaction.

## Official judging-criteria alignment

| Criterion                                                                                 | Evidence in Veil                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Submission proof still required                                                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Core Functionality — smooth operation with live or simulated TxLINE data                  | The exact release bytecode completed a same-market browser lifecycle through real TxLINE resolution, winning reveal, finalization, and claim. The `885`-byte resolve for fixture `18222446`, score `3–1`, is [`4ni9mmA9...yjQs6i`](https://explorer.solana.com/tx/4ni9mmA9tfe9LuVb6FHpz2CGkDFHSJqBWs2YtgAkJGryy9khkoecvB6VKP5j2XueGZpx5xZNQ14vAiZ22yqjQs6i?cluster=devnet); the claim is [`4XAkkfGa...pVSWgH`](https://explorer.solana.com/tx/4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH?cluster=devnet). | Show the coherent lifecycle in the video and repeat it on the final public host.                                                     |
| User Experience & Use Case — intuitive and compelling for soccer fans or analytical users | One guided primary action, no wallet extension, locally sealed ticket, countdowns, proof receipt, privacy disclosure, and Explorer links support a fan prediction-pool replay.                                                                                                                                                                                                                                                                                                                                                                          | Publish `TODO_PUBLIC_APP_URL`; complete the flow in a clean signed-out browser; record the successful path.                          |
| Code Quality & Logic — clean, documented, deterministic resolution and validation         | Canonical ABI, strict codecs, deterministic score rule, bounded CPI input, explicit return-data verification, security model, and failure-path tests.                                                                                                                                                                                                                                                                                                                                                                                                   | Pin [the public repository](https://github.com/marcelofeitoza/veil-txline) at `TODO_GIT_COMMIT_SHA` and run the final release suite. |

## TxLINE integration feedback

Implementation against the published interface made several strengths clear:

- the daily score-root PDA gives caller programs a compact verification anchor;
- `validate_stat_v2` can bind both score leaves while the caller derives its own
  winner; and
- the published IDL/examples made a raw, non-Anchor CPI integration possible.

The detailed engineering feedback is in
[`docs/API_FEEDBACK.md`](../API_FEEDBACK.md). In the credentialed integration,
the finalized score-proof endpoint returned a proof that fit the documented V2
ABI and validated successfully against the live TxLINE devnet program. The main
friction was bootstrap response-shape ambiguity: the activation endpoint
returned the token as plain text rather than the JSON shape implied by the
documentation, so the client now handles both without logging the credential.
No TxODDS issue has been filed yet.

## Deliberate limits

- Historical replay only; no live SSE experience is implemented.
- One binary score comparison, one fixture per market, and one fixed test stake.
- No AMM, order book, variable stake, mainnet deployment, or real-value
  wagering.
- The local Surfpool TxLINE program is a parser/ABI double, not a Merkle proof
  verifier and never devnet evidence.
- Hosted funding controls still require a distributed rate/budget limiter and
  spend alerts before public launch.

## Official references

- [Prediction Markets and Settlement track](https://superteam.fun/earn/listing/prediction-markets-and-settlement)
- [World Cup hackathon](https://superteam.fun/earn/hackathon/world-cup)
- [World Cup free-tier documentation](https://txline.txodds.com/documentation/worldcup)
- [On-chain validation documentation](https://txline.txodds.com/documentation/examples/onchain-validation)
- [Hackathon terms](https://txline.txodds.com/documentation/legal/hackathon-terms)
