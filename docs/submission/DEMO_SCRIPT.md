# Demo Script and Storyboard

Target runtime: **4 minutes 40 seconds**. The official maximum is five minutes.
The demo must show a working product, not slides alone.

## Recording gate

Do not record the final submission video until all of these are true:

- `TODO_PUBLIC_APP_URL` shows **SOLANA DEVNET · TXLINE**.
- Veil is verified executable on devnet at
  [`2mxft...sjbqJ`](https://explorer.solana.com/address/2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ?cluster=devnet),
  deployed in
  [transaction `5jME2f...4nFSE`](https://explorer.solana.com/tx/5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE?cluster=devnet).
- A real TxLINE proof completed the Veil → TxLINE CPI path in
  [transaction `4ni9mmA9...yjQs6i`](https://explorer.solana.com/tx/4ni9mmA9tfe9LuVb6FHpz2CGkDFHSJqBWs2YtgAkJGryy9khkoecvB6VKP5j2XueGZpx5xZNQ14vAiZ22yqjQs6i?cluster=devnet).
- The verified resolve link above and
  [claim `4XAkkfGa...pVSWgH`](https://explorer.solana.com/tx/4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH?cluster=devnet)
  open in Solana Explorer.
- The verified proof has 13 nodes, a 573-byte input, and an 885-byte complete
  transaction.
- The winning UI choice is **YES**, based on final score `3–1` for fixture
  `18222446`.
- No credential, secret key, raw licensed proof response, private RPC URL, or
  restricted third-party logo or mark appears anywhere in the recording.

The video may cut across countdown waits, but say that it is a cut and preserve
one coherent market/Position address. Never splice the synthetic local stub
into a segment labelled as real TxLINE.

## Storyboard

| Time      | Screen and action                                                                                                                           | Suggested narration                                                                                                                                                                                                                                                                                                                                                                                                   | Required evidence                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Open `TODO_PUBLIC_APP_URL`. Hold on the hero, network badge, and program link.                                                              | “Veil is a devnet prediction pool where your choice is sealed before settlement. TxLINE proves the final score on Solana; only a winning ticket needs to open.”                                                                                                                                                                                                                                                       | **SOLANA DEVNET · TXLINE**, Veil name, program address link.                                                                                                                                               |
| 0:20–0:43 | Scroll to “Your choice is sealed, not your wallet” and the privacy-boundary row.                                                            | “This is selective disclosure, not wallet anonymity. Solana still shows the funder, fixed test stake, market, timing, and commitment. Before reveal, the outcome and nonce are absent from account state.”                                                                                                                                                                                                            | Privacy disclosure visible on screen.                                                                                                                                                                      |
| 0:43–1:03 | Click **Start private replay**. Point to the generated local identity, Market link, and fixed test stake.                                   | “The browser creates a non-extractable signer in IndexedDB. The server derives one deterministic market for this identity and supplies test SOL only while its balance is zero, so a judge needs no wallet extension, purchase, or service account.”                                                                                                                                                                  | Fresh identity and Market address; no wallet popup.                                                                                                                                                        |
| 1:03–1:33 | Select **YES**, then click **Seal & commit**. Open the public market API in a second tab using the displayed Market and Position addresses. | “The browser generates a random nonce and sends only a domain-separated SHA-256 commitment. Here the committed Position reports `outcome: null` and `recipient: null`; the commitment, funder, and stake remain public.”                                                                                                                                                                                              | Commit signature plus `/api/markets/{market}?position={position}` showing `state: committed`, `outcome: null`, and `recipient: null`.                                                                      |
| 1:33–1:48 | Return to the app. Cut past the commit countdown, with a small caption: “commit window elapsed.” Click **Validate final proof**.            | “After committing closes, this server-only action fetches the allowlisted TxLINE proof and submits one bounded settlement transaction.”                                                                                                                                                                                                                                                                               | Same Market/Position as the previous shot. No synthetic badge or stub label.                                                                                                                               |
| 1:48–2:28 | Show the settlement receipt. Point first to “PROOF-BOUND ON CHAIN,” then to “SELECTED BY TXLINE API.” Open the resolve transaction.         | “Veil derives the daily root from the proof timestamp, requires TxLINE ownership, and CPIs into `validate_stat_v2`. TxLINE validated fixture 18222446 at three to one; Veil derived YES on-chain. The 885-byte transaction consumed 219,455 compute units. The receipt separates proof-bound fixture, scores, timestamp, and root from REST sequence, action, and status metadata, which V2 does not prove on-chain.” | Root `FtnZq4...192HdH`; [resolve transaction `4ni9mmA9...yjQs6i`](https://explorer.solana.com/tx/4ni9mmA9tfe9LuVb6FHpz2CGkDFHSJqBWs2YtgAkJGryy9khkoecvB6VKP5j2XueGZpx5xZNQ14vAiZ22yqjQs6i?cluster=devnet). |
| 2:28–2:51 | Return to the app and click **Reveal winning ticket**. Point to the Position state.                                                         | “Only the recipient can open the winning ticket. Reveal checks the committed outcome and nonce, then records the eligible winner. A losing opening can remain in the browser forever.”                                                                                                                                                                                                                                | Reveal signature and Position state `revealed`.                                                                                                                                                            |
| 2:51–3:23 | Cut past the reveal countdown with a caption. Click **Finalize settlement**, then point to the newly started settlement countdown.          | “Finalization is permissionless. Importantly, the claim window starts from this actual finalization transaction, so late finalization cannot erase a winner’s claim period.”                                                                                                                                                                                                                                          | Market enters `claims`; non-zero settlement deadline appears only after finalization.                                                                                                                      |
| 3:23–3:43 | Click **Claim payout** and open the claim transaction.                                                                                      | “The recipient signs one claim against the fixed payout snapshot. The program marks the Position before transferring, and duplicate claims are rejected in the test suite.”                                                                                                                                                                                                                                           | **Flow complete**, claim [`4XAkkfGa...pVSWgH`](https://explorer.solana.com/tx/4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH?cluster=devnet).                    |
| 3:43–4:12 | Open the two-participant section of `DEVNET_EVIDENCE.md`, then `ARCHITECTURE.md` and the final verification summary.                        | “A separate finalized run put two opposite sealed tickets in one pool. Only the winner opened and claimed both ten-million-lamport stakes; the losing Position still exposes neither outcome nor recipient. The implementation is a new Pinocchio program with bounded proof input, compiled-SBF tests, and an exact-ID Surfpool lifecycle.”                                                                          | Shared Market `EqT9x...ieo6`, pooled payout `20000000`, public repo at `TODO_GIT_COMMIT_SHA`, and truthful final test output.                                                                              |
| 4:12–4:32 | Open `docs/API_FEEDBACK.md` briefly, then return to the app’s historical-replay note.                                                       | “The daily-root model and validation primitive worked well. Our main feedback is to document proof-bound versus API-only fields and publish a raw CPI example plus packet-depth guidance. This is historical replay, so it proves the integration flow—not live pre-event secrecy.”                                                                                                                                   | Feedback and historical-replay limitation visible.                                                                                                                                                         |
| 4:32–4:40 | End on the proof receipt and program link.                                                                                                  | “Veil: commit first, let TxLINE prove the result, and reveal only if you win.”                                                                                                                                                                                                                                                                                                                                        | Product, TxLINE role, and working devnet evidence in one frame.                                                                                                                                            |

## Pre-recorded facts card

Keep this beside the recording setup so the narration uses verified values:

```text
Public app:                 TODO_PUBLIC_APP_URL
Public repo + revision:     https://github.com/marcelofeitoza/veil-txline @ TODO_GIT_COMMIT_SHA
Veil deployment tx:         5jME2fCnGbUsafdfDsMHj1tjVb2k7t4P6B2VHmiMvgSREVrQ8GKaEqACmPfCQBzwb8GrtjWWjge7eccX3Yg4nFSE
Deployment slot:            477254495
ProgramData:                Bc7Tt9KquYwHjv11Z6B2E4r3zFs4y7imSDyLFTjqLAeo
Deployed bytecode SHA-256:  6363f2d040e7f5e6b4e2b489667ba506342f15cc24407670f20b6a13f7705aba
Replay fixture:             18222446
Participant labels:         Argentina / Switzerland
Final score:                3 / 1
Winning pick:               YES
Proof timestamp ms:         1783828222499
Daily root:                 FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH
Proof nodes / input bytes:  13 / 573
Transaction bytes / CU:     885 / 219455
Resolve slot:               477259603
Resolve signature:          4ni9mmA9tfe9LuVb6FHpz2CGkDFHSJqBWs2YtgAkJGryy9khkoecvB6VKP5j2XueGZpx5xZNQ14vAiZ22yqjQs6i
Reveal signature:           2i8hHxbM9hM1uCipSFZ6psE95zNm4UY4MuLQXXfoNLniitNnLeXXqhB2dTVAAwSaSCK13RF16YK4UxneYHXQAsTC
Finalize signature:         4WGKHbwK6QsFaZSAY2MtBkkEQnLKKJpFrDAhwnrFe8rvDfZfExyHZj1to3gzdzw9AKJcWgs7HszW13moL2w9E5GC
Claim signature:            4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH
Pooled Market:              EqT9xUgd792wcYGQR5EbFbrMUt8RM2GzcgxYCru9ieo6
Pooled payout:              20000000 lamports from two 10000000-lamport stakes
Pooled claim signature:     2z1pAoWABjd36qrtN2FEir1pC8vamoSggav9yF7jB5nB8qfdVUwHUaLpZdGK2qxBaqcXQvs5aotWxpydogcKww25
```

## Editing and publishing checks

- Keep the final export at or below `05:00`; target `04:40` leaves margin.
- Use readable zoom and captions for addresses, scores, receipt fields, and
  transaction status.
- Do not call the historical replay a live prediction test.
- Do not call wallet activity anonymous or the stake hidden.
- Do not say REST `seq`, `action`, or `statusId` is proven on-chain.
- Do not describe a local **Exercise ABI stub** result as real TxLINE evidence.
- Do not show a failed/edited Explorer URL; test every link signed out first.
- Include the public video URL as `TODO_DEMO_VIDEO_URL` in the submission form.
