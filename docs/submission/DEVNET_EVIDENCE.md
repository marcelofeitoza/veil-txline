# Finalized Solana Devnet Evidence

This is the sanitized public evidence for Veil's browser-driven Solana devnet
tests. Every transaction below is finalized. The browser used the real Veil and
TxLINE devnet programs; no local TxLINE ABI stub was involved.

This evidence does **not** claim that the application is publicly hosted. It
also contains no credential, signer secret, ticket nonce, or raw TxLINE proof.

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
TxLINE's V2 on-chain payload.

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
recipient and outcome remain unset. This proves the ticket opening was not
published even though participation, funding, timing, and commitment metadata
remain public.

## Scope of the evidence

These finalized records establish both the real TxLINE settlement boundary and
Veil's commit → resolve → reveal → finalize → claim/refund state transitions on
Solana devnet. They do not establish live pre-event secrecy, wallet anonymity,
public-host availability, production security, an audit, or suitability for
real-value wagering.
