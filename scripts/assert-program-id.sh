#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"
VEIL_PROGRAM_KEYPAIR="${VEIL_REPO_ROOT}/.keys/veil_market-program-keypair.json"
VEIL_EXPECTED_PROGRAM_ID="2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ"

if ! command -v solana-keygen >/dev/null 2>&1; then
  echo "error: solana-keygen is required" >&2
  exit 1
fi

if [[ ! -f "${VEIL_PROGRAM_KEYPAIR}" ]]; then
  echo "error: missing the project-owned fixed-address Veil program keypair: ${VEIL_PROGRAM_KEYPAIR}" >&2
  echo "restore that exact ignored keypair from the project's secure key storage; a newly generated key will not derive ${VEIL_EXPECTED_PROGRAM_ID}" >&2
  exit 1
fi

if [[ -L "${VEIL_PROGRAM_KEYPAIR}" ]]; then
  echo "error: program keypair must be a regular project-owned file, not a symlink" >&2
  exit 1
fi

VEIL_ACTUAL_PROGRAM_ID="$(solana-keygen pubkey "${VEIL_PROGRAM_KEYPAIR}")"
if [[ "${VEIL_ACTUAL_PROGRAM_ID}" != "${VEIL_EXPECTED_PROGRAM_ID}" ]]; then
  echo "error: program keypair derives ${VEIL_ACTUAL_PROGRAM_ID}, expected ${VEIL_EXPECTED_PROGRAM_ID}" >&2
  exit 1
fi

VEIL_ID_SOURCES=(
  "${VEIL_REPO_ROOT}/packages/client/src/constants.ts"
  "${VEIL_REPO_ROOT}/programs/veil_market/src/lib.rs"
  "${VEIL_REPO_ROOT}/scripts/surfpool-local.mjs"
)
for VEIL_ID_SOURCE in "${VEIL_ID_SOURCES[@]}"; do
  if ! rg -Fq "${VEIL_EXPECTED_PROGRAM_ID}" "${VEIL_ID_SOURCE}"; then
    echo "error: expected program ID is missing from ${VEIL_ID_SOURCE}" >&2
    exit 1
  fi
done

echo "Program ID assertion passed: ${VEIL_EXPECTED_PROGRAM_ID}"
