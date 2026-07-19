# Finalized Solana Devnet Evidence

This is the sanitized public evidence for Veil's Solana devnet tests,
comprising a guarded CLI pooled proof and browser-driven lifecycles. Every
transaction below is finalized. Each run used the real Veil and TxLINE devnet
programs; no local TxLINE ABI stub was involved.

The signed-out judge build is publicly available at
[veil-txline.vercel.app](https://veil-txline.vercel.app). Its hosted winning run
below used build `7b325f6636ce`, whose
[main CI run](https://github.com/marcelofeitoza/veil-txline/actions/runs/29669312168)
passed. This document and the sanitized local artifacts contain no credential,
signer secret, ticket nonce, or raw TxLINE API JSON response. The linked winning
reveal and resolve transactions necessarily publish the winning opening and
canonical encoded validation input on-chain.

## Result selection

| Field             | Value                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixture           | `18222446`                                                                                                                                        |
| Participants      | Argentina vs Switzerland                                                                                                                          |
| Proof timestamp   | `1783828222499` ms                                                                                                                                |
| REST sequence     | `1306`                                                                                                                                            |
| Final scores      | Argentina `3`, Switzerland `1`                                                                                                                    |
| Derived outcome   | `1` / **YES**                                                                                                                                     |
| TxLINE daily root | [`FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`](https://explorer.solana.com/address/FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH?cluster=devnet) |

Fixture, proof timestamp, scores, and root are recorded in Veil's on-chain
receipt. Sequence `1306` is API-selection metadata and is not a field in
TxLINE's V2 on-chain payload. Participant names are configured display metadata,
not proof-bound V2 fields.

## Two-participant pooled payout

A guarded CLI run created two ephemeral participant keypairs, seeded each from
the project demo authority, and had each distinct funder sign and fund one
opposite-outcome Position. After the real TxLINE CPI resolved the shared Market,
the runner revealed only the winning ticket. The winner then claimed both fixed
stakes.

- Market:
  [`EqT9xUgd792wcYGQR5EbFbrMUt8RM2GzcgxYCru9ieo6`](https://explorer.solana.com/address/EqT9xUgd792wcYGQR5EbFbrMUt8RM2GzcgxYCru9ieo6?cluster=devnet)
- Winning Position:
  [`D4wP7WsNDjdkZ1Q8tzj7cVR8SqKbThQDYP7eYYoLT81D`](https://explorer.solana.com/address/D4wP7WsNDjdkZ1Q8tzj7cVR8SqKbThQDYP7eYYoLT81D?cluster=devnet)
- Unopened losing Position:
  [`EKHbmMXbuX7gEFgvTTai5pRYYwNswjmv12CqjgKe9HR7`](https://explorer.solana.com/address/EKHbmMXbuX7gEFgvTTai5pRYYwNswjmv12CqjgKe9HR7?cluster=devnet)
- Winning participant:
  [`8QRibJTuvEGRzUhBuUL9wpAUG6rJNEtMk2Co2ga38n9M`](https://explorer.solana.com/address/8QRibJTuvEGRzUhBuUL9wpAUG6rJNEtMk2Co2ga38n9M?cluster=devnet)
- Losing participant:
  [`5WkahzzhfJZ6nGCWSJ6PkYrHffrVvs4Q85Xw8iVvcHXL`](https://explorer.solana.com/address/5WkahzzhfJZ6nGCWSJ6PkYrHffrVvs4Q85Xw8iVvcHXL?cluster=devnet)

| Step                       | Finalized transaction                                                                                                                                           |        Slot | Compute units |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------: | ------------: |
| Initialize and seed users  | [`2vkv7R9g...QcuCBPD`](https://explorer.solana.com/tx/2vkv7R9gB5j9xoyiS5mH6wQr5oWpyzCNdqL1zUg7vCJu4jKFExqEncTzzca7tqdbVDF6MotBzP4tQNZ17QcuCBPD?cluster=devnet)  | `477270555` |        `8342` |
| Commit outcome `0`         | [`SfTBGHpN...mTvx8ZZ`](https://explorer.solana.com/tx/SfTBGHpNotTFEtmUue23HeNh19CdMtKaoKcYSydJu5AjBMHLvEKVY2EwL4CDZCBNB6ZMQCZEjjqho9izmTvx8ZZ?cluster=devnet)   | `477270558` |        `8201` |
| Commit outcome `1`         | [`ZpHqF4DN...JSqVZhgL`](https://explorer.solana.com/tx/ZpHqF4DNwsE4bZQPCrdgArcAj5GFS1CrcYjryenAgofma2peCkzkeDqq61tJWWznMoAERdkB8qdvJwzJSqVZhgL?cluster=devnet)  | `477270562` |        `9701` |
| Resolve through TxLINE CPI | [`54n176QK...K6JrFs9D`](https://explorer.solana.com/tx/54n176QKcfpNvkSWc5h5hsLoDqZeQjLfS7tJqTr36vUBFGERuMiqZ94DiYdhK32f56La8Un1dLkZeGoyK6JrFs9D?cluster=devnet) | `477270647` |      `219455` |
| Reveal winner only         | [`3xN9NLRh...LRb22XK`](https://explorer.solana.com/tx/3xN9NLRhDbw6BQmqAQKVr8pCgo6u8srGGWUUSYTL3Db4pXHntUq3E4DSNw7mvnR6gtcEEj6Bf1FFSPMujLRb22XK?cluster=devnet)  | `477270651` |        `4348` |
| Finalize pooled settlement | [`5H89ZbGf...GC3qouG`](https://explorer.solana.com/tx/5H89ZbGfehoRP158e5ntYWC1xKvmwL7y7y3znnmfhPy2iVhPUXmm6q2Y3QRJG1ekxKBeZgCuxkdJMxvorGC3qouG?cluster=devnet)  | `477270696` |        `2131` |
| Claim two-stake payout     | [`2z1pAoWA...ogcKww25`](https://explorer.solana.com/tx/2z1pAoWABjd36qrtN2FEir1pC8vamoSggav9yF7jB5nB8qfdVUwHUaLpZdGK2qxBaqcXQvs5aotWxpydogcKww25?cluster=devnet) | `477270699` |        `5917` |

The final Market state is `claims`: `totalPositions = 2`, `totalLocked =
20000000`, `revealedWinners = 1`, `payoutPerWinner = 20000000`, and `totalPaid
= 20000000` lamports. The winner's Position is `claimed` with outcome `1` and
its recipient published. The losing Position remains `committed`; its on-chain
recipient is the zero address and its outcome remains unset.

This makes the pooled economics reproducible by a maintainer with the required
project authority and TxLINE credentials, without persisting participant
private keys or the losing opening:

```sh
pnpm devnet:pooled-proof -- --confirm-devnet-pooled-proof
```

The command requires the owner-only demo-authority key and TxLINE credential
file described in the deployment guide. It stores only a sanitized, ignored
`0600` evidence artifact. Ephemeral participant private key material and the
losing ticket opening remain process-memory only. The winning ticket nonce and
canonical encoded validation input are published in their on-chain transactions
as required by the protocol, but are not copied into the artifact.

## Public-host winning browser lifecycle

This lifecycle was executed from the public production URL in a clean browser.
The client used a fresh browser-local identity, one coherent Market and
Position, and the guided primary action from start through payout.

- Market:
  [`6xx7kaK1yDWtYoxstasW1u5j39Frq6Z1vb95eJkxg8Qp`](https://explorer.solana.com/address/6xx7kaK1yDWtYoxstasW1u5j39Frq6Z1vb95eJkxg8Qp?cluster=devnet)
- Position:
  [`7tzKbmuPJDFUgn6VcKb2XSMJzFfBJKkMmLWKvn66krGV`](https://explorer.solana.com/address/7tzKbmuPJDFUgn6VcKb2XSMJzFfBJKkMmLWKvn66krGV?cluster=devnet)
- Recipient:
  [`BvzqsWnE7TVMuxec1PKxjd671i4esiS5yTBq6iZfRcbt`](https://explorer.solana.com/address/BvzqsWnE7TVMuxec1PKxjd671i4esiS5yTBq6iZfRcbt?cluster=devnet)

| Step                       | Finalized transaction                                                                                                                                           |        Slot | Compute units |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------: | ------------: |
| Commit                     | [`2eyqoUD1...Wt7DaMUr`](https://explorer.solana.com/tx/2eyqoUD15VhdN2hfqauFJ2DjLJhwZgi9aiQeUBbwjgVLVb8wQZtWRaNhS2q6xL3S27j12e3b8auDPbQpWt7DaMUr?cluster=devnet) | `477275959` |        `9701` |
| Resolve through TxLINE CPI | [`4QUso4mi...6iE1JRYX`](https://explorer.solana.com/tx/4QUso4midwQFDYvCSfkKHq5DxNZUbvyNQFwgibsNx1VfEL3dUtxPRoMCsUjHPfib13D6yFv2coFef2XH6iE1JRYX?cluster=devnet) | `477276201` |      `219455` |
| Reveal winning opening     | [`69MtSM85...Vw6pGLBh`](https://explorer.solana.com/tx/69MtSM85RU1tzVbt1ZUx1cG6bHrUtWsuhazLAW9BBqcQ16qqTF99rWkySYs1iEJ3trg3QodcM1oyfTcVw6pGLBh?cluster=devnet)  | `477276224` |        `4348` |
| Finalize settlement        | [`2MJax8J2...6bsU3feK`](https://explorer.solana.com/tx/2MJax8J2gtnip83EZDm2FGVAsjegYP2eVz4KB8KQPKwu6MvQwnNtFFa7RHZxK9gsU3hnRqDsVhZzQ4pz6bsU3feK?cluster=devnet) | `477276315` |        `2131` |
| Claim payout               | [`tYeEjKgB...N8XVtHqx`](https://explorer.solana.com/tx/tYeEjKgBkB8jcNVtkt7SW2PBMrHPnxmswFLM6EtRrzQkSUvNoyJJEDHFGi1sVFHqPCPqxBNe5Ji27bqN8XVtHqx?cluster=devnet)  | `477276340` |        `5917` |

The final Market state is `claims`, with `revealedWinners = 1`,
`payoutPerWinner = 10000000` lamports, and `totalPaid = 10000000` lamports.
The Position state is `claimed`, with recipient and winning outcome `1`
published by the reveal.

The resolve transaction is 885 bytes. It contains 13 proof nodes and a
573-byte raw validation input under Veil's canonical transaction formula. Its
logs show TxLINE invoke/success followed by Veil success.

## Recorded hosted lifecycle

The silent 1080p source capture in the video package records a second complete
run from the same public build. These are the exact Market, Position, and
transactions visible in that footage:

- Market:
  [`9DLrtXbsUyb9NveZrRzhRVPjnmxPt582jxSEfUrTAC6g`](https://explorer.solana.com/address/9DLrtXbsUyb9NveZrRzhRVPjnmxPt582jxSEfUrTAC6g?cluster=devnet)
- Position:
  [`JAaoTbafw5zBMJmht2zf4HGxgcBmi79V63EumbHCqgA4`](https://explorer.solana.com/address/JAaoTbafw5zBMJmht2zf4HGxgcBmi79V63EumbHCqgA4?cluster=devnet)
- Recipient:
  [`5RmoDL1rfNp5PqJL4NMu1gAiP3zjnBPKWmgYYUEKJ3qx`](https://explorer.solana.com/address/5RmoDL1rfNp5PqJL4NMu1gAiP3zjnBPKWmgYYUEKJ3qx?cluster=devnet)

| Step                       | Finalized transaction                                                                                                                                           |        Slot | Compute units |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------: | ------------: |
| Commit                     | [`2Jknh59u...GLwxkUmT`](https://explorer.solana.com/tx/2Jknh59uiyLbXjQErpytojktoixnz3V62zBogHGoSYFxexuE9TEzLCSRMxudadBNjzL6ZehwRY27jkiJGLwxkUmT?cluster=devnet) | `477277138` |       `11201` |
| Resolve through TxLINE CPI | [`phx7hJhF...fG4UwsAw`](https://explorer.solana.com/tx/phx7hJhFqoDsMpbqcdGLrzSWyNznhKvXEEf2QZPtFPTdptuManvesiqAoZGwukwmX2e4ZWmn5uEjTVefG4UwsAw?cluster=devnet)  | `477277480` |      `219455` |
| Reveal winning opening     | [`4MSjzpuq...MNsK7Fsj`](https://explorer.solana.com/tx/4MSjzpuqesigJ6iYeT2xs2eViL9jxmVxwm44kmXz3wSCngcrBxEySkRC6V5MthTucBAsxEX3WxoAuC4nMNsK7Fsj?cluster=devnet) | `477277512` |        `4348` |
| Finalize settlement        | [`3QV33t4h...mmd7Td5a`](https://explorer.solana.com/tx/3QV33t4hqoTXMuxfbY8LcgBEFLHJaaRUfRwCcEPPkexVRiV9z9Vb3BL8rEYkUdxpQXtrUKRipxUCqDtNmmd7Td5a?cluster=devnet) | `477277604` |        `2131` |
| Claim payout               | [`2aCq61Dk...M4weJvAG`](https://explorer.solana.com/tx/2aCq61Dkh8Z9y96ZEi25zytwxR4Me3HHhbQbYmh3KvQeoQdqvHyuLyp6GfigA7YmSujQqaY8zyaC1meM4weJvAG?cluster=devnet)  | `477277613` |        `5917` |

The final Market state is `claims`: `totalPositions = 1`, `totalLocked =
10000000`, `revealedWinners = 1`, `payoutPerWinner = 10000000`, and `totalPaid
= 10000000` lamports. The Position is `claimed` with outcome `1` and the
recipient above. The recorded resolve is 885 bytes and consumed 219455 CU. Its
canonical layout contains the same 13-node, 573-byte validation input documented
in this evidence and stated in the narration.

## Unopened-ticket refund path

A separate browser test committed a ticket but never revealed its opening:

- Market:
  [`95ovqZUWsn2DYHTyCwMvWBQQERZh9bYxvRNpUyChQSqX`](https://explorer.solana.com/address/95ovqZUWsn2DYHTyCwMvWBQQERZh9bYxvRNpUyChQSqX?cluster=devnet)
- Position:
  [`AAAnYuw7fEYg8drRmNhXgMPA1Q2x2cxnbNFpNsskNAPJ`](https://explorer.solana.com/address/AAAnYuw7fEYg8drRmNhXgMPA1Q2x2cxnbNFpNsskNAPJ?cluster=devnet)
- Resolve:
  [`5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet)
- Finalize to refunds:
  [`5bx6VEcP...11iiC14`](https://explorer.solana.com/tx/5bx6VEcPFCZixbzzsxBbwB5fWrTpTo9YHa3tvKacLeXx1H9BtLLrsGCMLB6afHhBbQLZHM3daBnxkDtGr11iiC14?cluster=devnet)
- Refund:
  [`YtuALtcy...qc136Ey`](https://explorer.solana.com/tx/YtuALtcy9w1UqK4eKXkRxQqEHos8XiCYGXUngfPMQT8TDvZvmEXkpP95DXnRsvkkT8VuGsNkt5GF3QZfqc136Ey?cluster=devnet)

The final Market state is `refunds`, with `revealedWinners = 0` and
`totalRefunded = 10000000` lamports. The Position state is `refunded`; its
recipient and outcome remain unset. This establishes that no successful reveal
was applied and that the opening is absent from final account state; account
state alone cannot rule out a failed reveal transaction exposing instruction
data. Participation, funding, timing, and commitment metadata remain public.

## Scope of the evidence

These finalized records establish the real TxLINE settlement boundary, a
two-participant pooled payout, and Veil's commit → resolve → reveal → finalize
→ claim/refund state transitions on Solana devnet. They do not establish live
pre-event secrecy, wallet anonymity, any public-host availability guarantee,
production security, an audit, or suitability for real-value wagering.
