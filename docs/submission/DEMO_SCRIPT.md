# Demo Video Package

Target: a public, signed-out video no longer than five minutes for the
**Prediction Markets and Settlement** track.

## Capture status

The coherent page-only lifecycle recording is complete. Its opening must be
replaced with the corrected post-deployment hero, and the Explorer/repository
inserts below must be added before narration. The lifecycle was captured from
[veil-txline.vercel.app](https://veil-txline.vercel.app) at 1920×1080 and 30
fps, with no desktop, credentials, ticket export, private RPC, or raw TxLINE
response visible. It is an ignored local artifact:

```text
artifacts/video/veil-guided-demo-silent.mp4
```

`ffprobe` reports H.264, 1920×1080, 30 fps, 96.4 seconds, and 6.8 MB. Do not
publish this pre-edit master because its opening retains superseded copy. The
recording contains four source segments joined at 26.3667, 53.7334, and 88.8667
seconds: start/commit, proof/reveal, finalize/claim, and a separate GitHub
pooled-evidence page. Countdown waits were omitted rather than accelerated
invisibly.

The recorded hosted lifecycle uses one coherent run:

- Market:
  [`9DLrtXbsUyb9NveZrRzhRVPjnmxPt582jxSEfUrTAC6g`](https://explorer.solana.com/address/9DLrtXbsUyb9NveZrRzhRVPjnmxPt582jxSEfUrTAC6g?cluster=devnet)
- Position:
  [`JAaoTbafw5zBMJmht2zf4HGxgcBmi79V63EumbHCqgA4`](https://explorer.solana.com/address/JAaoTbafw5zBMJmht2zf4HGxgcBmi79V63EumbHCqgA4?cluster=devnet)
- Commit:
  [`2Jknh59u...GLwxkUmT`](https://explorer.solana.com/tx/2Jknh59uiyLbXjQErpytojktoixnz3V62zBogHGoSYFxexuE9TEzLCSRMxudadBNjzL6ZehwRY27jkiJGLwxkUmT?cluster=devnet)
- Resolve:
  [`phx7hJhF...fG4UwsAw`](https://explorer.solana.com/tx/phx7hJhFqoDsMpbqcdGLrzSWyNznhKvXEEf2QZPtFPTdptuManvesiqAoZGwukwmX2e4ZWmn5uEjTVefG4UwsAw?cluster=devnet)
- Reveal:
  [`4MSjzpuq...MNsK7Fsj`](https://explorer.solana.com/tx/4MSjzpuqesigJ6iYeT2xs2eViL9jxmVxwm44kmXz3wSCngcrBxEySkRC6V5MthTucBAsxEX3WxoAuC4nMNsK7Fsj?cluster=devnet)
- Finalize:
  [`3QV33t4h...mmd7Td5a`](https://explorer.solana.com/tx/3QV33t4hqoTXMuxfbY8LcgBEFLHJaaRUfRwCcEPPkexVRiV9z9Vb3BL8rEYkUdxpQXtrUKRipxUCqDtNmmd7Td5a?cluster=devnet)
- Claim:
  [`2aCq61Dk...M4weJvAG`](https://explorer.solana.com/tx/2aCq61Dkh8Z9y96ZEi25zytwxR4Me3HHhbQbYmh3KvQeoQdqvHyuLyp6GfigA7YmSujQqaY8zyaC1meM4weJvAG?cluster=devnet)

Every transaction is finalized. The recording then shows the separate
two-participant Market `EqT9x...ieo6`, where one winner claimed both fixed
stakes and the losing Position remained unopened.

## Recommended finishing tool

Use [Descript](https://www.descript.com/pricing) Hobbyist for the final edit.
It accepts the MP4, supports paragraph-level
[AI speech](https://help.descript.com/hc/en-us/articles/10166020211085-Generate-text-to-speech-audio),
script-derived [captions](https://help.descript.com/hc/en-us/articles/37469585005197-Add-and-style-captions),
transcript/timeline editing, and a 1080p
[MP4 export](https://help.descript.com/hc/en-us/articles/10255814959245-Export-an-mp4-video-or-a-GIF).
The free tier is useful for rehearsal but its 720p/watermark limits are weaker
for text-heavy judging footage. Do not add an AI avatar or generated product
footage; the real application should remain the visual source.

Suggested workflow:

1. Import `veil-guided-demo-silent.mp4`.
2. Split the narration below into one scene per paragraph.
3. Generate each paragraph with one neutral ElevenLabs v3 stock voice, then
   convert generated speech to regular audio before detailed timing.
4. Add the signed-out Explorer, repository, and refreshed pooled-evidence clips
   listed below. Label both countdown joins and introduce the GitHub insert as
   **Separate finalized pooled run**.
5. Add two-line captions and correct the pronunciation dictionary below.
6. Export 1080p/30 fps, High quality, approximately −14 LUFS, then use
   `ffprobe` to verify duration under five minutes.
7. Upload to a public YouTube or Loom URL and verify playback signed out.

## Final shot list

| Time      | Visual                                                                                        |
| --------- | --------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Refreshed hero: Solana devnet, deployed program, Pinocchio, and V2 CPI.                       |
| 0:20–0:50 | Start the replay, choose YES, seal, and show the public commitment/Position UI.               |
| 0:50–1:25 | Label the commit-window join; validate TxLINE and show the proof-bound receipt.               |
| 1:25–1:55 | Reveal, label the reveal-window join, finalize, claim, and end on **Flow complete**.          |
| 1:55–2:20 | Signed-out Explorer: finalized resolve, TxLINE invoke/success, Veil success, metrics overlay. |
| 2:20–2:45 | Label and show the separate pooled evidence: two stakes paid to one winner, loser unopened.   |
| 2:45–3:05 | Repository inserts: standalone boundary, Pinocchio-only program, tests, and Surfpool.         |
| 3:05–3:20 | Historical-replay limitation; finish on the real TxLINE settlement receipt.                   |

The 96.4-second lifecycle source does not by itself support the narration
length. The final edit must use the additional Explorer, repository, and
evidence footage above rather than filling the gap with long static holds.

## Narration

This is Veil, a standalone Solana devnet prediction pool built from scratch for
TxODDS. A player commits first, TxLINE proves the final score, and only a winning
ticket needs to open. Its program uses Pinocchio directly—no Anchor—and CPIs
into the official TxLINE program's validate-stat-V-two instruction.

The privacy boundary is precise. Veil does not hide the wallet, fixed stake,
market, or timing. The browser keeps the choice and random nonce locally and
submits a SHA-256 commitment. The Position contains no choice or nonce, so a
losing ticket can remain unopened.

I'll start a real devnet replay. The browser creates a non-extractable signer in
Indexed D-B, and the demo supplies test S-O-L. Judges need no wallet extension,
account, purchase, or funds. I choose YES: Argentina scores strictly more than
Switzerland, then seal the ticket.

The commitment binds the ticket domain, Veil program, Market, outcome, fixed
stake, recipient, funder, and nonce. The Position address is derived afterward
from the Market, funder, and commitment. Participation and the stake remain
public—this is selective disclosure, not anonymity.

I've cut the countdown. Validate final proof fetches the allowlisted TxLINE
record and sends one packet-bounded transaction. Veil checks the proof envelope,
daily-root owner, and exact TxLINE return program and success byte. TxLINE proves
fixture one eight two two two four four six finished three to one, so Veil
derives YES on-chain. The receipt separates proof-bound score, fixture, keys and
period, and daily root from API-selected sequence, action, and status metadata.

The winner now reveals YES and the nonce. After the labelled reveal-window cut,
finalization snapshots the equal-share payout and starts a fresh claim window.
The recipient signs, receives the payout, and the interface reaches Flow
complete.

Here is the finalized resolve in Solana Explorer. Its logs show the official
TxLINE program invoked successfully, followed by Veil success. The transaction
is 885 bytes, carries a 573-byte validation input with 13 proof nodes, and used
219,455 compute units.

This separate finalized pooled run proves the economics. Two distinct funders
committed opposite outcomes into one Market, each staking ten million lamports.
Only the winner opened and claimed all twenty million; the losing Position
remains committed with outcome unset and recipient zero.

The public repository is fully standalone. It contains the Pinocchio program,
hand-written codecs, server-only resolver, compiled-S-B-F tests, and an
exact-address Surfpool environment. Surfpool makes local development
deterministic; every transaction shown here uses Solana devnet.

One honest limit: this is historical replay. The result was already knowable,
so it proves the real commitment and TxLINE settlement path, not live pre-event
secrecy. Veil's promise is narrower: seal the choice, prove the result, and
reveal only if you win.

## Pronunciation dictionary

- Veil — “vayl”
- TxODDS — “tee-ex odds”
- TxLINE — “tee-ex line”
- Pinocchio — “pin-OH-key-oh”
- Solana — “so-LAH-nuh”
- CPI — “C-P-I”
- V2 — “V two”
- SHA-256 — “S-H-A two fifty-six”
- SBF — “S-B-F”
- IndexedDB — “indexed D-B”
- lamports — “LAM-ports”
- nonce — “nahns”
- fixture `18222446` — “one eight two two two four four six”

## Remaining user action

The final narration/export and public video upload require the user's Descript
or chosen video account. Record the public URL in the submission form only
after signed-out playback, captions, audio level, 1080p text readability, and
the sub-five-minute duration are verified.
