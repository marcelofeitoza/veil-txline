#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"
VEIL_PROGRAM_KEYPAIR="${VEIL_REPO_ROOT}/.keys/veil_market-program-keypair.json"
VEIL_DEPLOYER_KEYPAIR="${VEIL_DEPLOYER_KEYPAIR:-${VEIL_REPO_ROOT}/.keys/veil-deployer-keypair.json}"
VEIL_DEVNET_RPC_URL="${VEIL_DEVNET_RPC_URL:-https://api.devnet.solana.com}"
VEIL_DEVNET_GENESIS_HASH="EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
VEIL_PROGRAM_ID="2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ"

if [[ "${1:-}" != "--confirm-devnet" ]]; then
  echo "usage: VEIL_DEPLOYER_KEYPAIR=.keys/veil-deployer-keypair.json scripts/deploy-devnet.sh --confirm-devnet" >&2
  exit 2
fi

for VEIL_COMMAND in solana solana-keygen; do
  if ! command -v "${VEIL_COMMAND}" >/dev/null 2>&1; then
    echo "error: ${VEIL_COMMAND} is required" >&2
    exit 1
  fi
done

if [[ ! -f "${VEIL_DEPLOYER_KEYPAIR}" ]]; then
  echo "error: missing standalone deployer keypair: ${VEIL_DEPLOYER_KEYPAIR}" >&2
  echo "create it with: solana-keygen new --no-bip39-passphrase -o .keys/veil-deployer-keypair.json" >&2
  exit 1
fi

if [[ -L "${VEIL_DEPLOYER_KEYPAIR}" ]]; then
  echo "error: deployer keypair must be a regular project-owned file, not a symlink" >&2
  exit 1
fi

VEIL_KEYS_DIR_REAL="$(cd "${VEIL_REPO_ROOT}/.keys" && pwd -P)"
VEIL_DEPLOYER_DIR_REAL="$(cd "$(dirname "${VEIL_DEPLOYER_KEYPAIR}")" && pwd -P)"
if [[ "${VEIL_DEPLOYER_DIR_REAL}" != "${VEIL_KEYS_DIR_REAL}" ]]; then
  echo "error: deployer keypair must be owned by this project under .keys/" >&2
  exit 1
fi

bash "${VEIL_SCRIPT_DIR}/assert-program-id.sh"

VEIL_ACTUAL_GENESIS_HASH="$(solana genesis-hash --url "${VEIL_DEVNET_RPC_URL}")"
if [[ "${VEIL_ACTUAL_GENESIS_HASH}" != "${VEIL_DEVNET_GENESIS_HASH}" ]]; then
  echo "error: RPC genesis hash ${VEIL_ACTUAL_GENESIS_HASH} is not Solana devnet" >&2
  exit 1
fi

bash "${VEIL_SCRIPT_DIR}/build-sbf.sh"

solana program deploy \
  "${VEIL_REPO_ROOT}/target/deploy/veil_market.so" \
  --url "${VEIL_DEVNET_RPC_URL}" \
  --keypair "${VEIL_DEPLOYER_KEYPAIR}" \
  --program-id "${VEIL_PROGRAM_KEYPAIR}" \
  --with-compute-unit-price 1000

solana program show "${VEIL_PROGRAM_ID}" --url "${VEIL_DEVNET_RPC_URL}"
