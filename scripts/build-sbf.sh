#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"
VEIL_SBF_OUT_DIR="${VEIL_REPO_ROOT}/target/deploy"

if ! command -v cargo >/dev/null 2>&1; then
  echo "error: cargo is required to build the SBF programs" >&2
  exit 1
fi

cd "${VEIL_REPO_ROOT}"

echo "Building fresh Pinocchio SBF artifacts..."
cargo build-sbf \
  --workspace \
  --features bpf-entrypoint \
  --sbf-out-dir "${VEIL_SBF_OUT_DIR}"

for VEIL_SBF_ARTIFACT in veil_market.so txline_test_stub.so; do
  if [[ ! -s "${VEIL_SBF_OUT_DIR}/${VEIL_SBF_ARTIFACT}" ]]; then
    echo "error: expected SBF artifact was not produced: ${VEIL_SBF_OUT_DIR}/${VEIL_SBF_ARTIFACT}" >&2
    exit 1
  fi
done

echo "SBF artifacts ready in ${VEIL_SBF_OUT_DIR}"
