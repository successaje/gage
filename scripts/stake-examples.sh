#!/usr/bin/env bash
# Stakes on the example claims of a testnet deployment, so the registry has
# open claims to browse and break.
#
#   KEY=<gnokey key name> scripts/stake-examples.sh
#
# The key must be the one that deployed the examples: only a claim's author
# can open it. The password is asked once and kept in memory only. Set
# GAGE_PASSWORD to skip the prompt. Idempotent: a claim that is no longer
# Pending is skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
GAGE="${GAGE_BIN:-bin/gage}"
LONG="${LONG:-500000}"   # about three weeks of Onyx blocks
SHORT="${SHORT:-3000}"   # about three hours: this one becomes Held

if [ -z "${KEY:-}" ]; then
  echo "KEY is required: the gnokey key that deployed the examples." >&2
  exit 1
fi
if [ ! -x "$GAGE" ]; then
  echo "bin/gage is missing. Run 'make build-cli' first." >&2
  exit 1
fi
NS="$(gnokey list 2>/dev/null | grep -E "^[0-9]+\. ${KEY} " | sed -E 's/.*addr: (g1[a-z0-9]+).*/\1/' || true)"
if ! [[ "$NS" =~ ^g1[a-z0-9]{38}$ ]]; then
  echo "No gnokey key named '$KEY'." >&2
  exit 1
fi
REGISTRY="gno.land/r/$NS/gage"
export GAGE_REMOTE="$REMOTE" GAGE_CHAIN_ID="$CHAIN_ID" GAGE_REGISTRY="$REGISTRY"

if [ -z "${GAGE_PASSWORD+x}" ]; then
  read -rs -p "Password for key '$KEY' (asked once): " GAGE_PASSWORD
  echo
fi
export GAGE_PASSWORD

qeval() {
  gnokey query vm/qeval -data "$REGISTRY.$1" -remote "$REMOTE" 2>/dev/null | sed -n 's/^data: //p'
}

# stake <example realm> <amount> <blocks>
stake() {
  local id
  id="$(qeval "ClaimIDByPath(\"gno.land/r/$NS/examples/$1\")" | sed -E 's/^\(([0-9]+) uint64\)$/\1/')"
  if [ -z "$id" ] || [ "$id" = "0" ]; then
    echo "  $1: not registered, skipped"
    return
  fi
  if ! qeval "GetClaim($id)" | grep -q '\\"state\\":\\"pending\\"'; then
    echo "  $1 (#$id): already staked, skipped"
    return
  fi
  echo "  $1 (#$id): staking $2 for $3 blocks"
  "$GAGE" stake "$id" --amount "$2" --blocks "$3" --key "$KEY" 2>&1 | grep -v rthc_afterfork | sed 's/^/    /'
}

echo "Staking on the example claims of $REGISTRY"
# Amounts can be overridden, for example on mainnet where the GNOT is real:
#   REMOTE=https://rpc.gno.land:443 CHAIN_ID=gnoland-1 QUICKSORT=8gnot ... scripts/stake-examples.sh
stake quicksortclaim "${QUICKSORT:-10gnot}" "$LONG"
stake sortclaim      "${SORT:-8gnot}"       "$LONG"
stake ledgerclaim    "${LEDGER:-5gnot}"     "$LONG"
stake safemathclaim  "${SAFEMATH:-5gnot}"   "$LONG"
stake kvclaim        "${KV:-3gnot}"         "$SHORT"
echo "Done."
