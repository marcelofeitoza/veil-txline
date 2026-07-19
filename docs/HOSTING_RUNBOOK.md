# Hosted Judge Runbook

Target: a public Vercel-hosted Next.js judge experience on Solana devnet. This
runbook records the deployed configuration and does not contain usable secrets.

## Readiness status

Verified locally on July 18, 2026 with Node 24, pnpm 10.15.1, and Next.js
16.2.10:

- `pnpm --filter @veil/web build` produces an optimized production build;
- `/`, `/api/config`, `/api/demo/session`, `/api/markets/[market]`, and
  `/api/markets/[market]/resolve` are dynamic Node.js routes;
- the two transaction-producing handlers declare `maxDuration = 60`;
- the web and API lint, type checks, and tests pass;
- a production server started with safe devnet placeholders reports
  `solana-devnet`, the expected Veil/TxLINE program addresses, the configured
  public RPC, and `demo.enabled = true` from `/api/config`; no transaction was
  attempted with those non-usable placeholders; and
- distinct private-RPC, JWT, API-token, authority-key, and HMAC canaries were
  absent from the rendered page, `.next/static`, and the complete `.next` build
  output.

The same production build also succeeds with no environment variables. At
runtime that configuration reports `surfpool-local`, a loopback RPC, build
`local`, and `demo.enabled = false`. A green build is therefore not a hosting
acceptance test.

The public production alias is
[veil-txline.vercel.app](https://veil-txline.vercel.app). Build
`7b325f6636ce` passed main CI, signed-out configuration/header checks, and a
complete finalized winning lifecycle through the real TxLINE devnet program.
The coherent hosted run and the separate pooled/refund evidence are recorded in
[`submission/DEVNET_EVIDENCE.md`](submission/DEVNET_EVIDENCE.md). A Vercel WAF
rule limits `POST /api/demo/session` to three requests per IP per ten minutes;
the disposable authority balance caps total devnet funding exposure. The
configured reserve is a non-atomic per-request preflight threshold, not a
distributed budget. Do not substitute the local ABI stub or a local browser
origin for this evidence.

## Vercel project settings

Import the standalone public repository as one Vercel project and use:

| Setting                                     | Value                                                                             |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| Root Directory                              | `apps/web`                                                                        |
| Include source files outside Root Directory | Enabled; `@veil/api` and `@veil/client` are workspace dependencies                |
| Framework Preset                            | Next.js                                                                           |
| Node.js                                     | 24.x                                                                              |
| Install Command                             | Automatic pnpm workspace install from the repository lockfile                     |
| Build Command                               | `pnpm build` from `apps/web`                                                      |
| Output Directory                            | Automatic Next.js output; do not override                                         |
| Production Branch                           | `main`; final submission pinned by tag `world-cup-submission`                     |
| System environment variables                | Enabled so `VERCEL_GIT_COMMIT_SHA` appears in `/api/config` as the build revision |
| Deployment Protection                       | Public production URL; a judge must not need a Vercel login or bypass token       |

Vercel's monorepo documentation recommends selecting the application directory
as the project Root Directory. Shared workspace packages require the “include
source files outside” setting, which is enabled by default for newer projects.
Do not set a separate output directory or split the same-origin API into another
project.

## Production environment

Add secrets only to the Production environment. Do not expose the production
TxLINE credentials or funded authority to automatic preview builds. If a
preview must exercise writes, give it a different disposable authority,
separate HMAC value, restricted credentials, and its own funding budget.

### Sensitive, server-only values

| Variable                     | Requirement                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `SOLANA_RPC_URL`             | HTTPS Solana devnet RPC. Treat a provider URL containing an API key as sensitive. Never reuse it as the browser URL. |
| `TXLINE_GUEST_JWT`           | Current TxLINE devnet guest JWT.                                                                                     |
| `TXLINE_API_TOKEN`           | Current activated TxLINE API token.                                                                                  |
| `VEIL_DEMO_AUTHORITY_SECRET` | JSON-encoded 64-byte Solana keypair array for the disposable demo authority.                                         |
| `VEIL_SESSION_HMAC_SECRET`   | At least 32 random characters; generate independently for this deployment.                                           |

None of these names may gain a `NEXT_PUBLIC_` prefix. Store them as sensitive
Vercel environment variables and do not print them in build logs, function
logs, screenshots, or the demo video.

### Required non-secret configuration

```dotenv
VEIL_NETWORK=devnet
NEXT_PUBLIC_SOLANA_RPC_URL=<browser-safe HTTPS devnet RPC with no private key>
TXLINE_BASE_URL=https://txline-dev.txodds.com

TXLINE_REPLAY_FIXTURE_ID=<real positive fixture ID>
TXLINE_REPLAY_SEQUENCE=<real non-zero REST sequence>
TXLINE_REPLAY_PROOF_TIMESTAMP_MS=<exact positive minTimestamp>
TXLINE_PARTICIPANT_1=<display label>
TXLINE_PARTICIPANT_2=<display label>
```

`NEXT_PUBLIC_SOLANA_RPC_URL` is intentionally browser-visible. It is the only
project-defined `NEXT_PUBLIC_` value and must be a public or browser-scoped
endpoint.

### Explicit demo policy

These values currently have code defaults, but set them explicitly in
Production so the judged configuration is reviewable and does not drift:

```dotenv
VEIL_FIXED_STAKE_LAMPORTS=10000000
VEIL_DEMO_FUNDING_LAMPORTS=30000000
VEIL_DEMO_BALANCE_CAP_LAMPORTS=100000000
VEIL_DEMO_AUTHORITY_RESERVE_LAMPORTS=100000000
VEIL_DEMO_TRANSACTION_FEE_ALLOWANCE_LAMPORTS=20000
VEIL_COMMIT_WINDOW_SECONDS=90
VEIL_RESOLUTION_WINDOW_SECONDS=600
VEIL_REVEAL_DURATION_SECONDS=30
VEIL_SETTLEMENT_DURATION_SECONDS=120
```

The demo derives one deterministic market per recipient and funds a new
recipient only when its balance is exactly zero. Market creation and funding
share one atomic transaction. An existing matching session reloads without
another transfer. These controls limit duplicate funding but do not make the
in-memory per-IP/global counters distributed across serverless instances.

## Production-grade public-funding gate

For any longer-lived or higher-value public deployment:

1. Keep only a disposable judge budget in the demo authority.
2. Fund the authority enough for the intended sessions, Market/Vault rent,
   fees, and the configured protected reserve.
3. Configure a platform-level rate limit on `POST /api/demo/session` or an
   equivalent shared single-writer budget guard.
4. Add balance/spend alerts and name the operator who can disable the endpoint.
5. Reconfirm the hosted profile uses the verified fixture `18222446`, whose
   proof resolved with 13 nodes, 573 raw input bytes, and an 885-byte complete
   transaction.
6. Retain the confirmed real Veil → TxLINE resolve link and verify the hosted
   receipt matches its `3–1` result and daily root
   `FtnZq4V8mp56GUNEGGXfL1MuyT81cvoz59yeKn192HdH`.

The current application reserve check protects a floor on each attempted
creation, but a distributed attacker can still consume the budget down to that
floor using many fresh identities. In-memory counters are defense in depth, not
the public-hosting control.

## Build and secret audit

Run from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @veil/api lint
pnpm --filter @veil/api typecheck
pnpm --filter @veil/api test
pnpm --filter @veil/web lint
pnpm --filter @veil/web typecheck
pnpm --filter @veil/web test
pnpm --filter @veil/web build
```

For a pre-deployment leak test, build with distinct throwaway canary values for
the five server-only values, start the production server locally, and verify that
none appears in either response or asset set:

```sh
curl -fsS http://127.0.0.1:3000/ | rg 'YOUR_UNIQUE_SECRET_CANARY'
rg -a 'YOUR_UNIQUE_SECRET_CANARY' apps/web/.next/static
rg -a 'YOUR_UNIQUE_SECRET_CANARY' apps/web/.next
```

All three searches must return no match. Do not perform this test with actual
credentials. The audit performed for this runbook used unrelated placeholders.

Why the boundary holds today:

- `next.config.ts` contains no `env` block that would inline server values;
- only `NEXT_PUBLIC_SOLANA_RPC_URL` is deliberately public;
- the page calls `getPublicConfig` from a force-dynamic Server Component;
- route handlers run in the Node.js runtime;
- `getPublicConfig` returns a Boolean `demo.enabled`, not the credential values;
  and
- browser code imports API data shapes as TypeScript-only imports.

Repeat the canary scan after any environment or server/client import-boundary
change.

## Production acceptance

After deployment, first inspect the public configuration without starting a
funded session:

```sh
curl -fsS https://veil-txline.vercel.app/api/config
curl -fsSI https://veil-txline.vercel.app/
```

`/api/config` must report all of the following:

```text
network:               solana-devnet
networkLabel:          SOLANA DEVNET
programAddress:        2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ
txlineProgramAddress:  6pW64gN1s2uqjHkn1unFeEjAwJkPGHoppGvS715wyP2J
publicRpcUrl:          the browser-safe RPC, never the private server RPC
buildSha:              first 12 characters of the submitted commit
demo.enabled:          true
demo.fixtureId:        the selected real fixture
```

The page response must include `Referrer-Policy: no-referrer`,
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and the configured
`Permissions-Policy`.

Then use a clean signed-out browser with no wallet extension:

1. Confirm no host login, access request, or deployment-protection challenge.
2. Confirm the header says **SOLANA DEVNET · TXLINE** and the program Explorer
   link targets devnet.
3. Complete one fresh start → commit → real TxLINE resolve → winning reveal →
   finalize → claim flow.
4. Confirm the receipt separates proof-bound score fields from API-selected
   sequence/action/status metadata.
5. Open every session transaction in Solana Explorer and retain the resolve and
   claim links.
6. Check browser responses, function logs, and built public assets for secrets
   or raw licensed proof data.

All six checks passed on July 18, 2026 BRT (July 19 UTC) for build
`7b325f6636ce`. Repeat them after any production deployment and update the
pinned release tag if code or configuration changes.

## Hosted-build handoff

The repository and hosting owner completed the following:

- publish the standalone repository and identify the exact release commit;
- create/import the Vercel project with `apps/web` as Root Directory and shared
  workspace files enabled;
- enter the five server-only sensitive values and the reviewed non-secret
  configuration in **Production only**;
- fund the disposable demo authority with devnet SOL while preserving the
  configured reserve;
- configure the host-level fixed-window WAF rule and protected authority
  reserve;
- disable judge-facing deployment protection;
- create the production deployment and return its immutable deployment URL,
  production alias, and Vercel deployment ID;
- run the `/api/config`, headers, clean-browser, and hosted lifecycle checks
  above, retaining the verified real TxLINE resolution evidence; and
- replace the public-app and hosted-transaction placeholders in the submission
  package.

No judge should be asked to create a Vercel account, Solana wallet, TxLINE
account, or paid subscription.

A shared distributed session budget and automated spend alerts are not present
on this Hobby deployment. The WAF is regional/IP-based, so distributed callers
can overshoot the configured reserve threshold. Total loss remains capped by
the disposable devnet balance, which must never contain real-value funds.

## Rotation and shutdown

- Changing any Vercel environment variable requires a new deployment; do not
  assume an existing deployment receives the new value.
- Rotate the JWT, API token, authority key, HMAC secret, and RPC credential
  immediately if any appears in a client response, log, screenshot, video, or
  repository history.
- Disable the funded session endpoint when judging ends or the licensed TxLINE
  access period expires, unless a separate license explicitly permits continued
  operation.

## Platform references

- [Vercel monorepos](https://vercel.com/docs/monorepos)
- [Vercel shared files outside Root Directory](https://vercel.com/docs/monorepos/monorepo-faq)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [Vercel system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables)
- [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- [Vercel function limits](https://vercel.com/docs/functions/limitations)
- [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)
