#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"

bash "${VEIL_SCRIPT_DIR}/build-sbf.sh"

cd "${VEIL_REPO_ROOT}"
cargo test -p veil-market --test lifecycle
