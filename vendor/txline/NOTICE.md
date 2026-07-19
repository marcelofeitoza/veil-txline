# TxLINE ABI reference notice

Veil interoperates with the public TxLINE devnet program. No TxLINE source,
IDL, API response, proof, or licensed sports-data snapshot is vendored here.
The program and client were written independently against the following public
interface reference:

- Repository: <https://github.com/txodds/tx-on-chain>
- Pinned commit: `b6981f31e6f230cc1ef1729c34182414a1419682`
- Devnet IDL path: `examples/devnet/idl/txoracle.json`
- Devnet IDL version: `1.5.6`
- Devnet IDL SHA-256: `1e7d55726eda9ad4d6ef62910fe5d7e007c687f4ff8b1c771a42b69b7089724e`
- Upstream licence: Apache License 2.0
- TxLINE devnet program: `6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J`

The Anchor-free bootstrap command manually encodes the pinned IDL's `subscribe`
discriminator `[254, 28, 191, 138, 156, 179, 183, 53]`, followed by the little-
endian `u16` service-level ID and `u8` week count. It supplies the pinned account
order directly through `@solana/kit`; no IDL or generated Anchor client is
included in the project.

The synthetic vectors under `tests/vectors/` contain invented fixture IDs,
scores, timestamps, and byte ranges. They are not TxLINE data and cannot be
used to infer an actual match or API response.

The local Surfpool test stub is an ABI/control-flow double. It does not perform
TxLINE Merkle validation and must never be described as upstream compatibility
or production settlement evidence.
