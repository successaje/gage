#!/usr/bin/env bash
# Seeds a LOCAL gnodev chain with staked example claims, so the app has a
# realistic mix to show: open claims, one that expires quickly, one Pending.
#
# It signs with gnodev's public development key. That key is printed in the
# Gno documentation and by gnodev itself at startup; it controls nothing of
# value and must never be used on a real network.
#
# Idempotent: a claim that is no longer Pending is skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE="${GAGE_REMOTE:-http://127.0.0.1:26657}"
REGISTRY="${GAGE_REGISTRY:-gno.land/r/gage/gage}"
CHAIN_ID="${GAGE_CHAIN_ID:-dev}"
GAGE="${GAGE_BIN:-bin/gage}"

if [ "$CHAIN_ID" != "dev" ]; then
  echo "seed.sh only runs against a local gnodev chain (chain id dev)." >&2
  exit 1
fi
if [ ! -x "$GAGE" ]; then
  echo "bin/gage is missing. Run 'make build-cli' first." >&2
  exit 1
fi

# Public gnodev development key (test1). Local chains only.
export GAGE_MNEMONIC="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"
export GAGE_REMOTE="$REMOTE" GAGE_REGISTRY="$REGISTRY" GAGE_CHAIN_ID="$CHAIN_ID"

qeval() {
  gnokey query vm/qeval -data "$REGISTRY.$1" -remote "${REMOTE#http://}" 2>/dev/null | sed -n 's/^data: //p'
}

claim_id() {
  qeval "ClaimIDByPath(\"gno.land/r/gage/examples/$1\")" | sed -E 's/^\(([0-9]+) uint64\)$/\1/'
}

# stake <example realm> <amount> <blocks>
stake() {
  local id
  id="$(claim_id "$1")"
  if [ -z "$id" ] || [ "$id" = "0" ]; then
    echo "  $1: not registered on this chain, skipped"
    return
  fi
  if ! qeval "GetClaim($id)" | grep -q '\\"state\\":\\"pending\\"'; then
    echo "  $1 (#$id): already staked, skipped"
    return
  fi
  echo "  $1 (#$id): staking $2 for $3 blocks"
  "$GAGE" stake "$id" --amount "$2" --blocks "$3" 2>&1 | grep -v rthc_afterfork | sed 's/^/    /'
}

echo "Seeding example claims on $REMOTE"
stake quicksortclaim 25gnot 100000
stake sortclaim      10gnot 100000
stake ledgerclaim    5gnot  50000
stake safemathclaim  3gnot  60      # expires in about a minute: 'make settle-demo' then makes it Held
echo "  kvclaim: left Pending on purpose"
echo "Done."

# Fund the web app's second local dev account (BIP-44 index 1 of the public
# gnodev test key) so that it can pay gas when playing the challenger.
DEV2=g1kcdd3n0d472g2p5l8svyg9t0wq6h5857nq992f
if ! gnokey query "bank/balances/$DEV2" -remote "${GAGE_REMOTE:-127.0.0.1:26657}" 2>/dev/null | grep -q '[1-9][0-9]*ugnot'; then
  echo "  funding local dev key #2 ($DEV2) with 1000 GNOT"
  mkdir -p .gnohome
  if ! gnokey list -home .gnohome 2>/dev/null | grep -q test1; then
    printf '%s\n\n\n' "source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast" |
      gnokey add test1 -recover -insecure-password-stdin -home .gnohome >/dev/null 2>&1
  fi
  echo | gnokey maketx send -to "$DEV2" -send 1000000000ugnot -gas-fee 1000000ugnot -gas-wanted 2000000 \
    -broadcast -chainid dev -remote "${GAGE_REMOTE:-127.0.0.1:26657}" -insecure-password-stdin -home .gnohome test1 >/dev/null 2>&1 &&
    echo "    done" || echo "    could not fund it (is the chain up?)"
fi
