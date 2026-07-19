#!/usr/bin/env bash

set -euo pipefail

VEIL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VEIL_REPO_ROOT="$(cd "${VEIL_SCRIPT_DIR}/.." && pwd)"
VEIL_GIT_ROOT="$(git -C "${VEIL_REPO_ROOT}" rev-parse --show-toplevel)"

if [[ "$(cd "${VEIL_GIT_ROOT}" && pwd -P)" != "$(cd "${VEIL_REPO_ROOT}" && pwd -P)" ]]; then
  echo "error: this project is not its own Git root" >&2
  exit 1
fi

if find "${VEIL_REPO_ROOT}" \
  \( -type d \( -name .git -o -name node_modules -o -name target -o -name .next \) \) -prune -o \
  -type l -print | grep -q .; then
  echo "error: symlinks are forbidden in the standalone project" >&2
  exit 1
fi

VEIL_MANIFESTS=(
  "${VEIL_REPO_ROOT}/Cargo.toml"
  "${VEIL_REPO_ROOT}"/programs/*/Cargo.toml
  "${VEIL_REPO_ROOT}/package.json"
  "${VEIL_REPO_ROOT}"/apps/*/package.json
  "${VEIL_REPO_ROOT}"/packages/*/package.json
)

if rg -n '(anchor-lang|anchor-spl|@coral-xyz/anchor|@project-serum/anchor)' "${VEIL_MANIFESTS[@]}"; then
  echo "error: Anchor framework dependency found; Veil is Pinocchio-only" >&2
  exit 1
fi

if rg -n "(^|[\"' =])(file:|link:|portal:)?\\.\\./" "${VEIL_MANIFESTS[@]}"; then
  echo "error: a manifest dependency escapes the standalone repository" >&2
  exit 1
fi

if rg -n '/Users/|/home/[^/]+/' "${VEIL_MANIFESTS[@]}"; then
  echo "error: an absolute developer path appears in a manifest" >&2
  exit 1
fi

VEIL_SECRET_ARTIFACTS=(
  ".keys/veil_market-program-keypair.json"
  "artifacts/local/surfpool.env"
  "artifacts/local/surfpool-authority-keypair.json"
  "artifacts/devnet/txline-credentials.env"
)

for VEIL_SECRET_ARTIFACT in "${VEIL_SECRET_ARTIFACTS[@]}"; do
  if git -C "${VEIL_REPO_ROOT}" ls-files --error-unmatch -- "${VEIL_SECRET_ARTIFACT}" >/dev/null 2>&1; then
    echo "error: secret artifact is tracked: ${VEIL_SECRET_ARTIFACT}" >&2
    exit 1
  fi
  if ! git -C "${VEIL_REPO_ROOT}" check-ignore --no-index -q -- "${VEIL_SECRET_ARTIFACT}"; then
    echo "error: secret artifact is not ignored: ${VEIL_SECRET_ARTIFACT}" >&2
    exit 1
  fi
done

VEIL_PARENT_CONTAINER="$(dirname "${VEIL_REPO_ROOT}")"
if [[ "$(basename "${VEIL_PARENT_CONTAINER}")" == "extra" ]]; then
  VEIL_PARENT_PRODUCT_NAME="$(basename "$(dirname "${VEIL_PARENT_CONTAINER}")")"
  if rg -ni "\\b${VEIL_PARENT_PRODUCT_NAME}\\b" "${VEIL_REPO_ROOT}" \
    --glob '!node_modules/**' \
    --glob '!target/**' \
    --glob '!.git/**'; then
    echo "error: parent-product naming leaked into the standalone project" >&2
    exit 1
  fi
fi

echo "Isolation checks passed for ${VEIL_REPO_ROOT}"
