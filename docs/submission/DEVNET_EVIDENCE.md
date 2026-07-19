# Finalized Solana Devnet Evidence

This is the sanitized public evidence for Veil's guarded CLI pooled proof and
browser-driven Solana devnet tests. Every transaction below is finalized. Each
run used the real Veil and TxLINE devnet programs; no local TxLINE ABI stub was
involved.

This evidence does **not** claim that the application is publicly hosted. This
document and the sanitized local artifacts contain no credential, signer
secret, ticket nonce, or raw TxLINE API JSON response. The linked winning reveal
and resolve transactions necessarily publish the winning opening and canonical
encoded validation input on-chain.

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
the demo faucet, and had each distinct funder sign and fund one opposite-outcome
Position. After the real TxLINE CPI resolved the shared Market, the runner
revealed only the winning ticket. The winner then claimed both fixed stakes.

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
`0600` evidence artifact. Ephemeral participant keys and the losing ticket nonce
never leave process memory. The winning ticket nonce and canonical encoded
validation input are published in their on-chain transactions as required by
the protocol, but are not copied into the artifact.

## Winning browser lifecycle

- Market:
  [`G6x3pRiuqH4MbUcQv1wMXmHAiDACEnMwgpvKuQtoj9MW`](https://explorer.solana.com/address/G6x3pRiuqH4MbUcQv1wMXmHAiDACEnMwgpvKuQtoj9MW?cluster=devnet)
- Position:
  [`5XmWzd4QCLYHC71uam1bAKYiRwM4U7SbRZ77KBVDVwGw`](https://explorer.solana.com/address/5XmWzd4QCLYHC71uam1bAKYiRwM4U7SbRZ77KBVDVwGw?cluster=devnet)
- Recipient:
  [`6qwe6YMPJY4VG8s1Ly3SkoJqsD7deTmCjRQiYjErnovS`](https://explorer.solana.com/address/6qwe6YMPJY4VG8s1Ly3SkoJqsD7deTmCjRQiYjErnovS?cluster=devnet)

| Step                       | Finalized transaction                                                                                                                                          |        Slot | Compute units |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------: | ------------: |
| Commit                     | [`2wR7Y6p...QoNn5C`](https://explorer.solana.com/tx/2wR7Y6pzmVTdSCEiDsCzDYAJBdMxqANNT2EjrynvqpxhNafzysRoq5BUQCNX2geQZkKbXuG5SSivsjksV6QoNn5C?cluster=devnet)   | `477259460` |       `12701` |
| Resolve through TxLINE CPI | [`4ni9mmA9...yjQs6i`](https://explorer.solana.com/tx/4ni9mmA9tfe9LuVb6FHpz2CGkDFHSJqBWs2YtgAkJGryy9khkoecvB6VKP5j2XueGZpx5xZNQ14vAiZ22yqjQs6i?cluster=devnet)  | `477259603` |      `219455` |
| Reveal winning opening     | [`2i8hHxbM...HXQAsTC`](https://explorer.solana.com/tx/2i8hHxbM9hM1uCipSFZ6psE95zNm4UY4MuLQXXfoNLniitNnLeXXqhB2dTVAAwSaSCK13RF16YK4UxneYHXQAsTC?cluster=devnet) | `477259685` |        `4348` |
| Finalize settlement        | [`4WGKHbwK...w9E5GC`](https://explorer.solana.com/tx/4WGKHbwK6QsFaZSAY2MtBkkEQnLKKJpFrDAhwnrFe8rvDfZfExyHZj1to3gzdzw9AKJcWgs7HszW13moL2w9E5GC?cluster=devnet)  | `477260466` |        `2131` |
| Claim payout               | [`4XAkkfGa...pVSWgH`](https://explorer.solana.com/tx/4XAkkfGaudVqZbE6MsGyoygYPuxNVwSSKTAJV4ErXDM6TANheisU3LHQXrgwS7cTmj8GhQPrrxsTy9LkTdpVSWgH?cluster=devnet)  | `477260502` |        `5917` |

The final Market state is `claims`, with `revealedWinners = 1`,
`payoutPerWinner = 10000000` lamports, and `totalPaid = 10000000` lamports.
The Position state is `claimed`, with recipient and winning outcome `1`
published by the reveal.

The resolve transaction is 885 bytes. It contains 13 proof nodes and a
573-byte raw validation input under Veil's canonical transaction formula. Its
logs show TxLINE invoke/success followed by Veil success.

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
pre-event secrecy, wallet anonymity, public-host availability, production
security, an audit, or suitability for real-value wagering.
