# Security model

Veil is a devnet hackathon prototype for hidden prediction choices. It is not
audited, is not a wallet-anonymity system, and must not hold real-value stakes.

## Privacy guarantee

Before reveal, a position publishes the funder, market, fixed stake, timing,
and a SHA-256 commitment. The selected binary outcome and 32-byte nonce remain
inside the browser. A successful winner reveal publishes both. A losing ticket
can remain unopened forever.

Veil does not hide the funding wallet, recipient, stake, transaction timing,
market participation, IP address, or server requests. Ticket export does not
back up the browser's non-extractable signing key.

## Trust boundaries

- The Pinocchio program enforces PDAs, deadlines, ticket openings, payout
  accounting, and a raw CPI to the fixed TxLINE devnet program address.
- TxLINE V2 proves the fixture, timestamp, period-100 score leaves, Merkle
  membership, and the score predicate. It does not include the REST `seq`,
  `action`, or `statusId`; those remain API-selected receipt metadata.
- The resolver keeps the TxLINE JWT, API token, and demo authority key on the
  server. They must never use a `NEXT_PUBLIC_` variable or enter logs/errors.
- The demo authority creates and funds isolated test sessions. It cannot choose
  a winning outcome, redirect a committed recipient, or bypass TxLINE CPI.
- A session recipient must sign its domain-separated UUID request. Hosted
  devnet requests also require same-origin browser headers and pass conservative
  in-memory per-IP/global limits.
- The local Surfpool TxLINE program is deliberately a strict ABI double, not a
  Merkle verifier. Only the real devnet TxLINE program is upstream evidence.
- Historical replay results are already knowable. Replay proves plumbing and
  settlement behavior, not live prediction secrecy against prior knowledge.

## On-chain invariants

- Status transitions are one-way.
- Commit, resolve, reveal, claim/refund, and sweep boundaries use the on-chain
  Clock, not client time.
- Every ticket binds the program, market, outcome, fixed stake, recipient,
  funder, and nonce.
- A recipient signs reveal and claim; a funder signs refund.
- Positions settle at most once.
- Payouts use tracked deposits, never the live vault balance.
- `paid + refunded + swept <= total_locked`.
- The settlement window starts when settlement is actually finalized (or when
  an unresolved market is cancelled), so delayed finalization cannot erase the
  claim window.
- Unsolicited vault donations do not inflate payouts or tracked sweep.

## Operational rules

- Bind Surfpool to loopback only. Its cheatcodes can rewrite arbitrary accounts
  and programs and are unsafe on an untrusted network.
- Never deploy `txline_test_stub.so` outside a local Surfpool instance.
- Deploy Veil with `.keys/veil_market-program-keypair.json`; the automatically
  generated `target/deploy/veil_market-keypair.json` has a different address.
- Use a fresh project-owned deployer under `.keys/`; do not use a machine's
  default Solana wallet implicitly.
- Verify the devnet genesis hash and the TxLINE program deployment before the
  final smoke test.
- Keep Surfpool RPC/TxLINE endpoints on loopback. The devnet profile requires an
  HTTPS RPC, verifies the devnet genesis hash, and sends TxLINE credentials only
  to the allowlisted development API host.
- The in-process session queue, rate counters, and reserve preflight do not
  coordinate atomically across serverless instances. The time-limited public
  devnet demo therefore uses a platform IP rate limit and only disposable test
  SOL, and documents the accepted concurrency risk. Any longer-lived or
  higher-value deployment requires an atomic distributed funding budget and
  balance/spend alerts before exposure.
- Keep proof responses and licensed sports data out of Git. Committed vectors
  are entirely synthetic.
- Rotate any credential that appears in a client bundle, log, issue, video, or
  repository history.

## Reporting

For this hackathon repository, open a private security report with the project
maintainer. Include the affected program ID or commit, reproduction steps, and
whether the issue applies to Surfpool, devnet, or both. Do not test with real
assets or public exploit transactions.
