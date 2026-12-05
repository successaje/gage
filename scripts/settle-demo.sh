#!/usr/bin/env bash
# Settles the short-lived safemath example on a LOCAL chain once it has
# expired, so the dev chain has a Held claim. Signs with gnodev's public
# development key (local chains only).
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE="${GAGE_REMOTE:-http://127.0.0.1:26657}"
REGISTRY="${GAGE_REGISTRY:-gno.land/r/gage/gage}"
CHAIN_ID="${GAGE_CHAIN_ID:-dev}"
if [ "$CHAIN_ID" != "dev" ]; then
  echo "settle-demo.sh only runs against a local gnodev chain." >&2
  exit 1
fi
export GAGE_REMOTE="$REMOTE" GAGE_REGISTRY="$REGISTRY" GAGE_CHAIN_ID="$CHAIN_ID"
export GAGE_MNEMONIC="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"

id="$(gnokey query vm/qeval -data "$REGISTRY.ClaimIDByPath(\"gno.land/r/gage/examples/safemathclaim\")" -remote "${REMOTE#http://}" 2>/dev/null | sed -n -E 's/^data: \(([0-9]+) uint64\)$/\1/p')"
if [ -z "$id" ] || [ "$id" = "0" ]; then
  echo "The safemath example is not registered on this chain." >&2
  exit 1
fi
"${GAGE_BIN:-bin/gage}" settle "$id" 2>&1 | grep -v rthc_afterfork
