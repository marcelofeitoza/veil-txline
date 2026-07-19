# Veil ABI v1

This file is the canonical, hand-owned wire contract shared by the Pinocchio
program and TypeScript client. Veil does not publish or consume an Anchor IDL.

All integers are little-endian. Every instruction starts with:

```text
offset  size  field
0       1     ABI version = 1
1       1     opcode
```

Trailing instruction bytes are rejected, except for `resolve_market`, whose
remaining bytes are the bounded raw TxLINE `StatValidationInput` value.

## Program and upstream addresses

```text
Veil:  2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ
TxLINE: 6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J
System: 11111111111111111111111111111111
```

## PDA seeds

```text
market   = ["market", authority[32], market_id_u64_le]
vault    = ["vault", market[32]]
position = ["position", market[32], funder[32], commitment[32]]
```

Canonical bumps are found by the client and checked by the program. Market,
vault, and position bumps are stored in their account headers.

## Ticket commitment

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

`outcome` is exactly `0` or `1`. Binding the funder and including it in the
position PDA prevents a copied commitment from occupying the intended
funder's position address. The nonce must come from a cryptographically secure
random source and never leaves the browser before reveal.

## Instructions

| Opcode | Name                  | Arguments after header                                                                                                                                                                                                       | Accounts                                         |
| -----: | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
|      0 | `initialize_market`   | market id `u64`, fixture id `i64`, fixed stake `u64`, commit deadline `i64`, resolution deadline `i64`, reveal duration `i64`, settlement duration `i64`, replay proof timestamp ms `i64`, mode `u8`, sweep recipient `[32]` | authority SW, market W, vault W, System          |
|      1 | `commit_position`     | commitment `[32]`                                                                                                                                                                                                            | funder SW, market W, vault W, position W, System |
|      2 | `resolve_market`      | daily-root bump `u8`, raw TxLINE `StatValidationInput`                                                                                                                                                                       | market W, daily root, TxLINE executable          |
|      3 | `reveal_winner`       | outcome `u8`, nonce `[32]`                                                                                                                                                                                                   | recipient S, market W, position W                |
|      4 | `finalize_settlement` | none                                                                                                                                                                                                                         | market W                                         |
|      5 | `claim`               | none                                                                                                                                                                                                                         | recipient SW, market W, vault W, position W      |
|      6 | `cancel_market`       | none                                                                                                                                                                                                                         | market W                                         |
|      7 | `refund`              | none                                                                                                                                                                                                                         | funder SW, market W, vault W, position W         |
|      8 | `sweep`               | none                                                                                                                                                                                                                         | market W, vault W, sweep recipient W             |

`S` means signer and `W` means writable. Account order and count are exact.

Market mode `0` is live: the proven timestamp in milliseconds must not predate
the commit deadline. Mode `1` is an explicitly labelled historical replay and
must resolve against the exact non-zero proof timestamp stored at creation.
Live markets require reveal and settlement windows of at least 300 and 3,600
seconds. Historical replays require at least 15 and 60 seconds respectively.

## Account header

Every Veil-owned account starts with:

```text
0..4  ASCII "VEIL"
4     kind: 1 Market, 2 Position, 3 Vault
5     layout version = 1
6     PDA bump
7     state/status
```

### Market (272 bytes)

```text
8..40    authority [32]
40..72   sweep recipient [32]
72..80   market id u64
80..88   TxLINE fixture id i64
88..96   fixed stake u64
96..104  commit deadline i64 seconds
104..112 resolution deadline i64 seconds
112..120 reveal duration i64 seconds
120..128 settlement duration i64 seconds
128..136 replay proof timestamp i64 milliseconds (0 in live mode)
136..144 resolved at i64 seconds (0 before resolution)
144..152 proven timestamp i64 milliseconds (0 before resolution)
152..160 reveal deadline i64 seconds (0 before resolution)
160..168 settlement deadline i64 seconds (0 before finalization/cancellation)
168..176 total positions u64
176..184 total locked lamports u64
184..192 revealed winner count u64
192..200 payout per winner u64
200..208 total paid u64
208..216 total refunded u64
216..224 swept amount u64
224..228 score 0 i32
228..232 score 1 i32
232       winning outcome u8 (255 before resolution)
233       mode u8: 0 Live, 1 HistoricalReplay
234       vault bump u8
235       reserved = 0
236..268 validated daily-root address [32]
268..270 epoch day u16
270..272 reserved = 0
```

Market status in header byte 7:

```text
0 Open
1 Reveal
2 Claims
3 Refunds
4 Closed
```

### Position (152 bytes)

```text
8..40    market [32]
40..72   commitment [32]
72..104  funder [32]
104..136 recipient [32] (zero before a successful reveal)
136..144 fixed stake u64
144       revealed outcome u8 (255 before reveal)
145..152 reserved = 0
```

Position state in header byte 7:

```text
0 Committed
1 Revealed
2 Claimed
3 Refunded
```

### Vault (8 bytes)

The vault contains only the common header and is program-owned. Tracked stake
never includes its rent reserve or unsolicited lamports.

## TxLINE resolve policy

The program accepts raw Borsh bytes for `StatValidationInput`, parses them with
a checked cursor, and forwards the exact same bytes. It requires:

- `ts == fixture_summary.update_stats.min_timestamp`;
- the market fixture id;
- valid bounded proof vectors and canonical boolean bytes;
- exactly two stat leaves, in order, keys `1` and `2`;
- period `100` for both leaves;
- a daily-root PDA derived from the proof timestamp's epoch day and owned by
  the hardcoded TxLINE program.

Veil constructs the 18-byte `NDimensionalStrategy` itself to prove
`stat[0] - stat[1] == score_0 - score_1`. It invokes TxLINE with discriminator
`[208, 215, 194, 214, 241, 71, 246, 178]`, immediately reads return data, and
requires the returning program to be TxLINE and the exact bytes to be `[1]`.

The winning outcome is derived on-chain: `1` when score 0 is strictly greater,
otherwise `0`. The TxLINE V2 payload does not carry the REST record's `seq` or
`action`; Veil does not claim those values are proven on-chain. Period `100` is
the on-chain final-score binding currently available to this integration.
