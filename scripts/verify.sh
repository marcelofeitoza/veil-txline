#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"

cd "${VEIL_REPO_ROOT}"

bash "${VEIL_SCRIPT_DIR}/check-isolation.sh"
bash "${VEIL_SCRIPT_DIR}/assert-program-id.sh"

cargo fmt --all -- --check
cargo check --workspace --all-targets
cargo test --workspace --lib

pnpm format:check
pnpm lint
pnpm check
pnpm audit --prod --audit-level high
pnpm build

bash "${VEIL_SCRIPT_DIR}/test-sbf.sh"
pnpm surfpool:check
pnpm surfpool:e2e

echo "Complete release verification passed."
