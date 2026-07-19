# Project Boundary

This directory is an independent hackathon project. Its location under a larger local workspace does not make that workspace, its products, or its code part of this project.

## Forbidden dependencies

- No imports, path dependencies, workspace references, or symlinks outside this project root.
- No copied application or program source.
- No copied circuits, proving keys, verification keys, IDLs, test vectors, fixtures, or generated clients.
- No reused program IDs, deployment authorities, wallets, API credentials, domains, package scopes, or cloud projects.
- No reused product name, logo, screenshots, prose, claims, or submission materials.
- No build command may read a parent directory.

## Allowed inputs

- General engineering knowledge.
- Independently implemented privacy and Solana design patterns.
- Official TxODDS/TxLINE documentation and APIs.
- Public open-source dependencies after licence review and attribution.
- Freshly generated local/devnet keys and cryptographic artifacts.

## Repository isolation

- This directory has its own `.git` root and `main` branch.
- Package-manager workspaces stop at this directory.
- CI runs from this directory on a clean checkout.
- Deployment configuration and secrets are owned only by this project.
- The eventual public repository contains no reference to private parent paths.

## Checks before publishing

Run from this directory:

```sh
pnpm isolation
```

The check enforces:

- Git top-level is this directory.
- Cargo and package manifests contain no dependency path that escapes it.
- Internal `workspace:*` package links resolve only inside this repository.
- No source-controlled symlinks bridge into another workspace.
- No Anchor framework dependency appears in any manifest.
- When this repository is nested under `extra/`, its parent product name does
  not appear anywhere in the project.

Also inspect dependency licences, generated artifacts, Git history, environment files, deployed bundle contents, and repository secrets before making the repository public.

## Privacy-claim discipline

Every privacy statement must identify:

- what value is hidden;
- from whom it is hidden;
- for how long it remains hidden;
- what metadata remains public;
- which assumptions or trusted components remain.

The base MVP may claim hidden prediction choices before reveal. It may not claim wallet anonymity, hidden stake amounts, or fully private settlement.
