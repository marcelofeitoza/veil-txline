# TxLINE integration feedback

This feedback comes from implementing a new Pinocchio caller, hand-written
TypeScript codec, server-only proof resolver, synthetic compatibility vectors,
and a strict local CPI double against the pinned public TxLINE devnet ABI.

## What worked well

- The daily score-root PDA makes proof anchoring understandable and cheap for a
  caller program.
- `validateStatV2` is expressive enough to bind two final score leaves and let
  Veil derive its winner instead of trusting a keeper-supplied outcome.
- The free World Cup service level and guest activation flow make a judge demo
  possible without requiring judges to purchase a token or subscription.
- The published devnet IDL and example repository made an Anchor-free raw CPI
  integration possible.

## Friction and requested improvements

1. **Document the V2 semantic boundary prominently.** `StatValidationInput`
   does not contain REST `seq`, `action`, or `statusId`. A caller can prove the
   fixture/timestamp/stat leaves/period/predicate, but cannot prove that the HTTP
   record literally had `action = game_finalised`. An explicit table of
   proof-bound versus API-only fields would prevent overclaims.
2. **Publish a raw CPI example.** A minimal native/Pinocchio example should show
   the exact discriminator, account list, Borsh argument order, strategy bytes,
   compute budget, and `get_return_data` check for the returning program ID plus
   exact Borsh bool.
3. **Specify timestamp units at every boundary.** The proof uses milliseconds
   while Solana Clock deadlines use seconds. Naming fields with `_ms`/`_seconds`
   would remove an easy settlement bug.
4. **Specify hash transport encodings.** The API schema should state whether a
   32-byte hash is an integer array, hex, or base64 for every endpoint/version.
5. **Publish proof-depth and packet guidance.** For Veil's legacy transaction,
   the complete resolve transaction with a compute-budget instruction is
   `456 + 33N` bytes, so the 1,232-byte network limit permits at most 23 total
   proof nodes. A canonical v0/ALT recommendation would help larger proofs.
6. **Expose deployment compatibility metadata.** Publish the current devnet
   program deployment slot and binary hash alongside the IDL version/checksum,
   or provide a signed compatibility manifest. An upgradeable program can drift
   while an old IDL checksum stays unchanged.
7. **Offer a small licensed deterministic replay fixture.** A stable fixture,
   sequence, proof timestamp, and expected validation result would make CI
   possible without redistributing general sports data.

## Veil's defensive interpretation

Veil calls only the hardcoded devnet program, derives the root from the proof
timestamp, requires keys `1` then `2` and period `100`, enforces a strict
1,232-byte-safe payload bound, and labels the REST sequence/action/status as API
metadata rather than on-chain facts. The local fixture is explicitly synthetic.
