# Judge Testing Guide

Veil's primary judging path is a hosted Solana devnet replay backed by the real
TxLINE devnet program. It requires a modern browser only: no wallet extension,
software purchase, token purchase, subscription, crypto account, or paid
service.

## Hosted devnet walkthrough

Application: [veil-txline.vercel.app](https://veil-txline.vercel.app)<br>
Expected revision: the final release tag `world-cup-submission` once created;<br>
until then, use the production build reported by `/api/config`.<br>
Expected Veil program:
[`2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet)

Verified deployment evidence:

- [deployment transaction `5jME2f...4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet),
  slot [`477254495`](https://explorer.solana.com/block/477254495?cluster=devnet);
- [ProgramData `Bc7Tt9...qLAeo`](https://explorer.solana.com/address/Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo?cluster=devnet); and
- dumped bytecode SHA-256
  `6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba`,
  verified identical to the release artifact.

Real TxLINE compatibility is separately evidenced by the public-host
[resolve transaction `4QUso4mi...6iE1JRYX`](https://explorer.solana.com/tx/4QUso4midwQFDYvCSfkKHq5DxNZUbvyNQFwgibsNx1VfEL3dUtxPRoMCsUjHPfib13D6yFv2coFef2XH6iE1JRYX?cluster=devnet):
fixture `18222446`, final score `3–1`, daily root
[`FtnZq4...192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet), `885` transaction
bytes, `219455` CU, and confirmed TxLINE invoke/success followed by Veil
success. The same browser market then completed reveal, finalization, and claim;
all finalized signatures are in
[`DEVNET_EVIDENCE.md`](DEVNET_EVIDENCE.md). The signed-out production alias,
security headers, public configuration, and complete hosted lifecycle have all
been tested.

The verified release profile and real-devnet run use:

```text
Participant 1:       Argentina
Participant 2:       Switzerland
Final score:         3–1
Winning UI choice:   YES
Commit window:       90 seconds
Reveal window:       30 seconds
Settlement window:   120 seconds
Resolve transaction: https://explorer.solana.com/tx/4QUso4midwQFDYvCSfkKHq5DxNZUbvyNQFwgibsNx1VfEL3dUtxPRoMCsUjHPfib13D6yFv2coFef2XH6iE1JRYX?cluster=devnet
Claim transaction:   https://explorer.solana.com/tx/tYeEjKgBkB8jcNVtkt7SW2PBMrHPnxmswFLM6EtRrzQkSUvNoyJJEDHFGi1sVFHqPCPqxBNe5Ji27bqN8XVtHqx?cluster=devnet
```

### Successful claim path

1. Open [veil-txline.vercel.app](https://veil-txline.vercel.app) in a clean
   signed-out browser. Confirm the header
   says **SOLANA DEVNET · TXLINE**, not **SURFPOOL LOCAL** or **TXLINE ABI
   STUB**.
2. Wait for **LOCAL IDENTITY** to show an address, then click **Start private
   replay**. The app derives one deterministic market for that recipient and
   supplies a small amount of test SOL to the browser's non-extractable signer
   only when its balance is exactly zero. A different request UUID cannot create
   a second funded market for that identity.
3. Confirm that Market links to Solana Explorer and that the page shows a fixed
   test stake. No wallet popup should appear.
4. Select **YES** and click **Seal & commit** before the
   displayed commit countdown expires.
5. Optional state inspection: open
   `/api/markets/{market}?position={position}` using the addresses shown by the
   UI. Before reveal, the Position should show:

   ```json
   {
     "state": "committed",
     "recipient": null,
     "outcome": null
   }
   ```

   The same response intentionally exposes the commitment, funder, fixed stake,
   and timing metadata.

6. When the commit countdown ends, click **Validate final proof**. The app
   should enter **REVEAL** and display a settlement receipt.
7. In **PROOF-BOUND ON CHAIN**, confirm fixture, two final scores, daily root,
   score keys `1 + 2`, and period `100`. In **SELECTED BY TXLINE API**, confirm
   the UI warns that REST sequence/action/status are metadata rather than V2
   on-chain fields.
8. Open the resolve transaction from **SESSION TRANSACTIONS**. It should be a
   successful devnet transaction that invokes Veil and the official TxLINE
   program `6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J`.
9. Click **Reveal winning ticket** before the reveal countdown expires. This
   publishes the winning outcome and nonce and moves the Position to
   `revealed`.
10. At reveal expiry, click **Finalize settlement**. Confirm the Market enters
    **CLAIMS** and starts a new settlement countdown; that deadline is created
    by finalization, not resolution.
11. Click **Claim payout** before the settlement countdown expires. The primary
    action should become **Flow complete** and the claim transaction should
    succeed.

Expected interactive time is approximately three minutes plus devnet
confirmation latency. The browser must remain on the same origin because its
signer and ticket are stored locally. Do not clear site data between commit and
reveal.

### Losing-ticket/refund path

Use a separate clean browser profile and select **NO**.

1. Commit and resolve as above.
2. The app will not offer a winning reveal for the losing ticket.
3. At reveal expiry, click **Finalize settlement**.
4. When no winning Position was revealed in that isolated market, the Market
   enters **REFUNDS**.
5. Click **Refund unopened ticket**. The fixed stake returns to the public
   funder without publishing the ticket's outcome or nonce.

This path tests an unopened losing ticket. It does not hide the fact that the
address participated.

## What the hosted test establishes

- The browser flow is usable without a wallet extension or purchased asset.
- The committed Position does not contain the selected outcome or nonce.
- A real TxLINE devnet CPI validates the final score used by Veil.
- The on-chain program, not the keeper, derives the winning outcome.
- Winning reveal, finalization, and one claim complete on devnet.
- A zero-winner market can refund an unopened ticket.

The hosted historical replay does **not** establish live prediction secrecy,
wallet anonymity, mainnet readiness, an audit, or legal suitability for
real-value wagering.

## Deterministic local reproduction

The local path is a reproducible implementation test and fallback review path.
It uses synthetic data and a TxLINE ABI double; it does not verify a real Merkle
proof and cannot replace the hosted devnet evidence.

Prerequisites and platform details are in
[`docs/LOCAL_DEVELOPMENT.md`](../LOCAL_DEVELOPMENT.md). From a public checkout:

```sh
pnpm install --frozen-lockfile
pnpm isolation
pnpm surfpool:check
pnpm surfpool:e2e
```

For the browser flow, use two terminals.

Terminal 1:

```sh
pnpm surfpool
```

After it prints `Surfpool local runtime ready`, Terminal 2:

```sh
source artifacts/local/surfpool.env
pnpm dev
```

Open <http://localhost:3000>. Choose **YES**, because the invented fixture is
participant 1 = 2 and participant 2 = 1. The local UI uses these exact labels
and windows:

```text
Start private replay
Seal & commit             before 30 seconds
Exercise ABI stub         after the commit deadline
Reveal winning ticket     within 15 seconds of resolution
Finalize settlement       after reveal expiry
Claim payout              within the new 120-second settlement window
```

The 180-second resolution window is the maximum time in which the stub resolve
may occur. A successful local result proves the Veil lifecycle and the expected
TxLINE V2 ABI shape against the synthetic double only.

## Public interfaces

The hosted Next.js deployment exposes four same-origin routes:

```text
GET  /api/config
POST /api/demo/session
GET  /api/markets/{market}?position={position}
POST /api/markets/{market}/resolve
```

`POST /api/demo/session` requires an ownership signature created by the browser
flow. TxLINE credentials and the demo authority are server-only. The upstream
TxLINE call used by the resolver is:

```text
GET https://txline-dev.txodds.com/api/scores/stat-validation
    ?fixtureId={fixtureId}&seq={sequence}&statKeys=1,2
```

## Troubleshooting

| Symptom                                          | Meaning or recovery                                                                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Demo setup pending**                           | Hosted server configuration is incomplete. Report it with the displayed build revision; this is a release failure, not a judge prerequisite. |
| Identity remains **creating…**                   | Enable Web Crypto and IndexedDB in a current browser. No extension is required.                                                              |
| Commit window expired                            | Use a fresh private browser window or clear this site's data, then start a new isolated replay.                                              |
| Existing committed session after reload          | Keep the same site's IndexedDB data; the ticket and non-extractable signer are required for reveal/claim.                                    |
| **Waiting for next phase** after a losing result | Wait for reveal expiry, finalize, then use the refund action.                                                                                |
| Resolve reports a proof/packet error             | Record the request ID and stop. Do not substitute the local ABI-stub result for the failed real integration.                                 |
| Explorer link does not show devnet               | Stop and report it; the submitted deployment must use Solana devnet.                                                                         |

Issue contact: [GitHub Issues](https://github.com/marcelofeitoza/veil-txline/issues)
