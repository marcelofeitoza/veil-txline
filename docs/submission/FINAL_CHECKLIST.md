# Final Submission Checklist

Official close: **July 19, 2026 at 23:59 UTC**.<br>
Winner announcement: **July 29, 2026 at 15:00 UTC**.

The Prediction Markets and Settlement brief says the demo video is an absolute
initial-screening requirement. Do not submit while any release blocker below is
unchecked.

## Release blockers

- [x] Veil is deployed and executable on Solana devnet at
      [`2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet),
      with deployment
      [transaction `5jME2f...4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet).
- [x] A real allowlisted TxLINE proof completed the Veil → official TxLINE CPI
      path in
      [hosted transaction `4QUso4mi...6iE1JRYX`](https://explorer.solana.com/tx/4QUso4midwQFDYvCSfkKHq5DxNZUbvyNQFwgibsNx1VfEL3dUtxPRoMCsUjHPfib13D6yFv2coFef2XH6iE1JRYX?cluster=devnet).
- [x] The real proof fits all limits: 13 proof nodes, 573 raw input bytes, 885
      serialized transaction bytes, and 219455 compute units.
- [x] [veil-txline.vercel.app](https://veil-txline.vercel.app) works in a clean signed-out browser without a
      wallet, account, fee, purchase, token, subscription, or credential.
- [x] `https://github.com/marcelofeitoza/veil-txline` is public.
- [ ] The final submission revision is pushed, passes CI, and is pinned by tag
      `world-cup-submission`.
- [ ] The final narrated video URL is public, plays signed out, is at most five
      minutes, and shows the working app plus real TxLINE devnet evidence.
- [x] Placeholder tokens in `docs/submission/` have been replaced with public
      values or explicit pending user actions.
- [ ] The eligible natural-person participant/team is registered through
      Superteam and has no more than three members.

## Official judging criteria

### Core Functionality

- [x] Complete simulated TxLINE-shaped lifecycle exists locally:
      initialize → commit → CPI → reveal → finalize → claim.
- [x] Local fixture and UI explicitly identify the TxLINE program as an ABI
      double, not a Merkle verifier.
- [x] Devnet ProgramData
      [`Bc7Tt9...qLAeo`](https://explorer.solana.com/address/Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo?cluster=devnet)
      at deployment slot
      [`477254495`](https://explorer.solana.com/block/477254495?cluster=devnet)
      dumps to the release bytecode SHA-256
      `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`.
- [x] The real proof for fixture `18222446` succeeded with score keys `1,2`,
      period `100`, and final score `3–1`.
- [x] Veil accepted daily root
      [`FtnZq4...192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet)
      through the official TxLINE CPI path.
- [x] The confirmed logs show TxLINE invoke/success followed by Veil success,
      which requires Veil's exact TxLINE return-program/data check to pass.
- [x] Commit, real TxLINE resolve, winning reveal, finalization, and claim all
      succeeded in one clean browser-driven devnet flow, recorded in
      [`DEVNET_EVIDENCE.md`](DEVNET_EVIDENCE.md).
- [x] Two independently funded opposite Positions shared one Market; only the
      winner revealed and claimed both fixed stakes, while the losing Position
      remained sealed.
- [x] Losing-ticket/no-reveal refund was smoke-tested separately without
      publishing the ticket opening.
- [x] The complete flow was repeated successfully on public hosted build
      `7b325f6636ce`.
- [ ] The final deployed revision passes signed-out configuration, header, and
      clean-browser acceptance checks.
- [ ] Video clearly shows how TxLINE powers the backend and settlement.

### User Experience and Use Case

- [x] The app has one countdown-driven primary action and a browser-local
      non-extractable judge identity.
- [x] Demo creation derives one deterministic market per recipient and funds
      only a recipient whose balance is exactly zero; changing the request UUID
      cannot create another funded market.
- [x] Privacy copy says the choice is sealed but the wallet, stake, timing, and
      participation are public.
- [x] Proof-bound data and API-selection metadata appear in separate receipt
      sections.
- [x] Fresh desktop browser flow completes without console or UI errors.
- [ ] Fresh mobile viewport has readable controls, countdowns, receipts, and no
      horizontal overflow.
- [ ] Judge funding survives expected concurrent use without draining the
      protected authority reserve.
- [x] Vercel WAF limits `POST /api/demo/session` to three requests per IP per
      ten minutes. The reserve is a non-atomic per-request preflight threshold,
      not a distributed budget cap.
- [ ] A devnet-authority balance/spend alert is monitored during judging.
- [x] Historical replay limitation is visible and stated in the narration script.

### Code Quality and Logic

- [x] Resolution rule is deterministic: outcome `1` only when participant 1's
      period-100 score is strictly greater; a draw is outcome `0`.
- [x] Canonical byte ABI, PDA seeds, account layouts, deadlines, and invariants
      are documented in `spec/ABI.md` and `ARCHITECTURE.md`.
- [x] TxLINE target program, daily-root owner/address, payload shape, return
      program, and exact return bytes are checked.
- [x] Raw TxLINE input and complete transaction packet are bounded.
- [x] Success, malformed input, wrong ownership, false/missing return,
      deadline, duplicate-settlement, and accounting paths have automated
      coverage.
- [ ] Public-checkout verification passes from the submitted revision:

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

- [x] Maintainer checkout with the ignored fixed-address program keypair passes
      `pnpm verify`.
- [x] CI is green on hosted build `7b325f6636ce` at
      [run 29669312168](https://github.com/marcelofeitoza/veil-txline/actions/runs/29669312168).
- [ ] CI is green on the final tagged submission revision.

## Official submission requirements

### Demo video — absolute requirement

- [ ] Runtime is at most `05:00`; target is approximately `03:20`.
- [ ] Opens with the problem and the working hosted application.
- [ ] Shows **SOLANA DEVNET · TXLINE**, not the local stub badge.
- [ ] Shows no-wallet session creation, commit, resolve, receipt, winning
      reveal, finalization, and claim.
- [ ] Shows a public Position with `outcome: null` and `recipient: null` before
      reveal.
- [ ] Opens the real resolve and claim transactions in Solana Explorer.
- [ ] States the exact privacy boundary and historical-replay limitation.
- [ ] States that REST `seq`, `action`, and `statusId` are API metadata, not V2
      proof fields.
- [ ] Does not show secrets, raw licensed proof payloads, private RPC URLs, or
      unsupported claims.
- [ ] Public URL plays with no sign-in, region restriction, or access request.

### Public repository

- [x] Repository is an independent Git root with an intentional public history.
- [x] `pnpm isolation` passes and no path/import/symlink escapes this root.
- [x] README links architecture, ABI, security, development, deployment,
      judge-testing, demo, feedback, and submission docs.
- [x] Public repository contains no `.env`, keypair, JWT, API token, proof
      response, private RPC credential, licensed raw sports data, or build
      artifact with secrets.
- [x] Dependencies and vendored public interfaces have attribution and
      compatible licenses.
- [x] The public repository URL is recorded in the official form copy.
- [ ] The final tag and commit are pinned in the technical documentation after
      release. The official form itself requests only the repository URL.

### Application access

- [ ] Hosted website or functional devnet endpoint remains available throughout
      judging.
- [x] Signed-out hosted acceptance required no fee, charge, wallet, account, or
      purchase.
- [ ] `/api/config` reports `solana-devnet`, the declared Veil program, and the
      submitted build SHA.
- [ ] Demo authority has sufficient disposable devnet SOL, a protected reserve,
      rate controls, and alerts.
- [ ] All Explorer links explicitly target devnet and open signed out.
- [ ] [GitHub Issues](https://github.com/marcelofeitoza/veil-txline/issues) is monitored during judging.

### Brief technical documentation

- [x] Core idea and use case are in `docs/submission/SUBMISSION_DRAFT.md`.
- [x] Architecture and deterministic settlement logic are in `ARCHITECTURE.md`.
- [x] Exact manual program interface is in `spec/ABI.md`.
- [x] Security/privacy/trust limits are in `SECURITY.md`.
- [ ] Judge and local instructions are current and tested.
- [x] The submission names the exact TxLINE endpoint used:

  ```text
  GET https://txline-dev.txodds.com/api/scores/stat-validation
      ?fixtureId={fixtureId}&seq={sequence}&statKeys=1,2
  ```

- [x] The submission names the on-chain `validate_stat_v2` CPI and official
      TxLINE devnet program address.

### TxLINE feedback

- [x] Engineering feedback from the public interface is documented in
      `docs/API_FEEDBACK.md`.
- [x] The real credentialed API success is recorded in
      `docs/submission/SUBMISSION_DRAFT.md`.
- [x] Real service friction and issue-report status are recorded in
      `docs/submission/SUBMISSION_DRAFT.md`.
- [x] Feedback distinguishes documentation/local-fixture experience from an
      actual TxLINE API request.

## Eligibility, law, IP, and data

- [ ] An eligible natural-person participant or team owns the entry, and a
      registered human submitter files it through Superteam.
- [ ] Every team member is at least 18, legally eligible, and listed; the team
      contains at most three people.
- [ ] Work is original to this hackathon; public pre-existing dependencies are
      attributed and the submitted implementation contains significant new
      work.
- [ ] The entry uses TxLINE as its primary sports-result source and meets this
      track's brief.
- [ ] The app and materials use no FIFA name, logo, mark, tournament emblem, or
      language implying endorsement or affiliation.
- [ ] The prototype is clearly devnet-only, unaudited, and not offered for
      real-value wagering.
- [ ] Applicable gambling, gaming, financial, consumer-protection, securities,
      sanctions, and local laws have been reviewed for the participant and
      deployment jurisdictions.
- [ ] Raw TxLINE API JSON and licensed off-chain payloads are not redistributed,
      published, sublicensed, or committed to Git. Protocol-required canonical
      validation input remains public in Solana transactions; the demo shows
      only the derived receipt fields needed to explain the integration.
- [ ] A post-event plan disables TxLINE access when the hackathon license ends,
      unless a separate written license is obtained.
- [ ] The team has reviewed the
      [TxODDS Hackathon Terms](https://txline.txodds.com/documentation/legal/hackathon-terms)
      and Superteam platform terms.

## Final link and evidence manifest

Replace this entire table with final public values before submission.

| Evidence                          | Final value                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hosted app                        | [veil-txline.vercel.app](https://veil-txline.vercel.app)                                                                                                        |
| Public repository                 | [github.com/marcelofeitoza/veil-txline](https://github.com/marcelofeitoza/veil-txline)                                                                          |
| Submitted commit                  | Release tag `world-cup-submission`, created after the public video URL is committed                                                                             |
| Demo video                        | Pending final narrated public YouTube/Loom URL                                                                                                                  |
| Veil program Explorer page        | [Devnet program](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet)                                               |
| Veil deployment transaction       | [`5jME2f...4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet)      |
| Deployment slot                   | [`477254495`](https://explorer.solana.com/block/477254495?cluster=devnet)                                                                                       |
| ProgramData                       | [`Bc7Tt9...qLAeo`](https://explorer.solana.com/address/Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo?cluster=devnet)                                             |
| Deployed bytecode SHA-256         | `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`                                                                                              |
| Real TxLINE resolve               | [`4QUso4mi...6iE1JRYX`](https://explorer.solana.com/tx/4QUso4midwQFDYvCSfkKHq5DxNZUbvyNQFwgibsNx1VfEL3dUtxPRoMCsUjHPfib13D6yFv2coFef2XH6iE1JRYX?cluster=devnet) |
| Resolve slot                      | [`477276201`](https://explorer.solana.com/block/477276201?cluster=devnet)                                                                                       |
| Verified fixture / score          | `18222446` / `3–1`                                                                                                                                              |
| Resolve bytes / CU                | `885` / `219455`                                                                                                                                                |
| Veil binary SHA-256               | `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`                                                                                              |
| TxLINE binary SHA-256             | `a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562`                                                                                              |
| Winning reveal                    | [`69MtSM85...Vw6pGLBh`](https://explorer.solana.com/tx/69MtSM85RU1tzVbt1ZUx1cG6bHrUtWsuhazLAW9BBqcQ16qqTF99rWkySYs1iEJ3trg3QodcM1oyfTcVw6pGLBh?cluster=devnet)  |
| Finalization                      | [`2MJax8J2...6bsU3feK`](https://explorer.solana.com/tx/2MJax8J2gtnip83EZDm2FGVAsjegYP2eVz4KB8KQPKwu6MvQwnNtFFa7RHZxK9gsU3hnRqDsVhZzQ4pz6bsU3feK?cluster=devnet) |
| Claim                             | [`tYeEjKgB...N8XVtHqx`](https://explorer.solana.com/tx/tYeEjKgBkB8jcNVtkt7SW2PBMrHPnxmswFLM6EtRrzQkSUvNoyJJEDHFGi1sVFHqPCPqxBNe5Ji27bqN8XVtHqx?cluster=devnet)  |
| TxLINE daily root                 | [`FtnZq4...192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet)                                            |
| CI run                            | [run 29669312168](https://github.com/marcelofeitoza/veil-txline/actions/runs/29669312168)                                                                       |
| Judge support                     | [GitHub Issues](https://github.com/marcelofeitoza/veil-txline/issues)                                                                                           |
| Superteam submission confirmation | Pending user review, terms acceptance, and final submission                                                                                                     |

## Last 30 minutes

- [ ] Search the repository for unresolved placeholders and resolve every result in public
      submission material.
- [ ] Open every final link in a clean signed-out browser.
- [ ] Run one fresh winning judge flow and retain signatures/screenshots.
- [ ] Confirm video duration, audio, captions, and 1080p text readability.
- [ ] Confirm repository visibility and submitted revision.
- [ ] Paste the final technical description, endpoint, feedback, and links into
      Superteam without losing formatting.
- [ ] Submit before July 19, 2026 at 23:59 UTC.
- [ ] Save the submission confirmation and do not rotate or redeploy anything
      until the evidence manifest is updated.

## Official sources

- [Prediction Markets and Settlement track](https://superteam.fun/earn/listing/prediction-markets-and-settlement)
- [World Cup hackathon](https://superteam.fun/earn/hackathon/world-cup)
- [World Cup documentation](https://txline.txodds.com/documentation/worldcup)
- [Hackathon terms](https://txline.txodds.com/documentation/legal/hackathon-terms)
