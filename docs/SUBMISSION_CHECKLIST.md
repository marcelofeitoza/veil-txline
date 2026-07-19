# Submission checklist

## Product

- [ ] Hosted page loads in a clean browser with no wallet extension.
- [ ] `/api/config` reports `solana-devnet` and the declared Veil address.
- [ ] Judge session is funded with test SOL and requires no purchase/account.
- [x] Real TxLINE proof resolution completes against devnet in
      [transaction `5p4QKAm...2SBYbq`](https://explorer.solana.com/tx/5p4QKAm9k5vqLGuDZymLYWQQvnijDZTUkydKRQjYbZNkcDKgtqLMx1EnGVwDRNKAq4MRWSyVewJozPPR4P2SBYbq?cluster=devnet).
- [x] Winning reveal, finalize, and claim complete against devnet; see
      [`submission/DEVNET_EVIDENCE.md`](submission/DEVNET_EVIDENCE.md).
- [x] Losing/no-reveal refund path is finalized with the Position opening still
      unset.
- [ ] Explorer links open the correct program, market, and transactions.
- [ ] Privacy and historical-replay limitations are visible without scrolling
      into documentation.

## Verification

- [ ] The public clean-checkout command sequence in
      `docs/LOCAL_DEVELOPMENT.md` passes without private keys.
- [ ] `pnpm verify` passes in a maintainer checkout after restoring the exact
      ignored fixed-address program keypair from secure project storage.
- [ ] `pnpm isolation` finds no parent dependency, product name, or symlink.
- [x] Devnet program ID is
      `2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ`.
- [x] Real resolve transaction is 885 bytes, below 1,232.
- [x] Real TxLINE CPI compute usage is 219455 CU, below 1.4M.
- [x] TxLINE binary SHA-256 is
      `a645f9d61fc06e743a5bbcb0ebac0a6d7fdd7387dae67f413ab9b769950a3562`.
- [ ] TxLINE program deployment slot is recorded in the public evidence.
- [ ] No JWT, API token, proof response, wallet secret, or licensed data appears
      in Git history, build output, browser bundle, logs, or video.

## Submission artifacts

- [ ] Public standalone Git repository and independent history.
- [ ] Accessible devnet app/endpoint.
- [ ] Demo video no longer than five minutes.
- [ ] README, architecture, ABI, security model, deployment guide, TxLINE API
      feedback, and attribution are linked.
- [ ] Video states exactly what is hidden and what remains public.
- [ ] Video distinguishes synthetic Surfpool development from real devnet proof
      validation.
- [ ] Project is entered only in Prediction Markets and Settlement.
- [ ] Human participant/team registration and eligibility are complete.
- [ ] Submission is sent before July 19, 2026 at 23:59 UTC.

## Final clean-browser pass

- [ ] Re-open every submitted URL in a signed-out browser.
- [ ] Complete one fresh judge flow.
- [ ] Confirm mobile layout, no horizontal overflow, and readable error states.
- [ ] Capture program address, deployment transaction, successful resolution,
      claim, repository commit, hosted build, and submission confirmation.
