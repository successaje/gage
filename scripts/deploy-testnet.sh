#!/usr/bin/env bash
# Deploys the Gage packages and example claims to the Onyx testnet.
#
#   KEY=<gnokey key name> scripts/deploy-testnet.sh
#
# The packages are deployed under the key's own address as namespace:
#   gno.land/p/gage/...  ->  gno.land/p/<address>/...
#   gno.land/r/gage/...  ->  gno.land/r/<address>/...
# and the example claims name that address as their Author.
#
# The script asks for the key's password once and hands it to gnokey for each
# transaction. It is kept in memory only: never printed, never written to
# disk. Set GAGE_PASSWORD to skip the prompt. No mnemonic is ever read.
#
#   REWRITE_ONLY=1 NAMESPACE=<g1...> scripts/deploy-testnet.sh
# only writes the rewritten copy to a new temp directory and prints its path.
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
# Onyx asks 1ugnot per 1000 gas; this is twice that for the gas wanted below.
GAS_FEE="${GAS_FEE:-200000ugnot}"
GAS_WANTED="${GAS_WANTED:-100000000}"
DEV_ADDR="g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" # Author in the local examples

home_args=()
if [ -n "${GNOKEY_HOME:-}" ]; then home_args=(-home "$GNOKEY_HOME"); fi

if [ "${REWRITE_ONLY:-}" = "1" ]; then
  NS="${NAMESPACE:?REWRITE_ONLY needs NAMESPACE=<g1 address>}"
else
  if [ -z "${KEY:-}" ]; then
    echo "KEY is required: the name of a key created with 'gnokey add'." >&2
    echo "Usage: KEY=mykey scripts/deploy-testnet.sh" >&2
    exit 1
  fi
  NS="$(gnokey list ${home_args[@]+"${home_args[@]}"} 2>/dev/null | grep -E "^[0-9]+\. ${KEY} " | sed -E 's/.*addr: (g1[a-z0-9]+).*/\1/' || true)"
fi
if ! [[ "$NS" =~ ^g1[a-z0-9]{38}$ ]]; then
  echo "Could not find an address for the namespace (key '${KEY:-}')." >&2
  exit 1
fi

# Always a brand-new directory, so nothing is ever overwritten or removed.
OUT="$(mktemp -d)"

# Copy the deployable packages only: no test realms, no test files.
copy_pkg() { # <dir under gno/>
  mkdir -p "$OUT/$1"
  find "gno/$1" -maxdepth 1 -type f \( -name '*.gno' -o -name 'gnomod.toml' \) ! -name '*_test.gno' -exec cp {} "$OUT/$1/" \;
}

# Dependency order: interface, registry, code under test, then claims.
DIRS=(
  p/gage r/gage
  examples/p/sorts examples/p/quicksort examples/p/ledger examples/p/safemath examples/p/kv
  examples/r/sortclaim examples/r/quicksortclaim examples/r/ledgerclaim examples/r/safemathclaim examples/r/kvclaim
)
for d in "${DIRS[@]}"; do copy_pkg "$d"; done
if [ "${WITH_TESTS:-}" = "1" ]; then
  # Used to check the rewrite locally with `gno test`.
  for d in "${DIRS[@]}"; do find "gno/$d" -maxdepth 1 -name '*_test.gno' -exec cp {} "$OUT/$d/" \; ; done
  touch "$OUT/gnowork.toml"
fi

# Rewrite the namespace segment of every import and module path, and the
# Author constant of the example claims.
find "$OUT" -type f \( -name '*.gno' -o -name 'gnomod.toml' \) -print0 |
  xargs -0 perl -pi -e "s#gno\.land/(p|r)/gage/#gno.land/\$1/${NS}/#g; s#${DEV_ADDR}#${NS}# if /^const Author = /"

echo "Rewritten packages: $OUT (namespace $NS)"
if [ "${REWRITE_ONLY:-}" = "1" ]; then
  exit 0
fi

if [ -z "${GAGE_PASSWORD+x}" ]; then
  read -rs -p "Password for key '$KEY' (asked once): " GAGE_PASSWORD
  echo
fi

for d in "${DIRS[@]}"; do
  path="$(sed -n -E 's/^module = "(.*)"$/\1/p' "$OUT/$d/gnomod.toml")"
  echo "Deploying $path"
  printf '%s\n' "$GAGE_PASSWORD" | gnokey maketx addpkg \
    -insecure-password-stdin \
    -pkgpath "$path" -pkgdir "$OUT/$d" \
    -gas-fee "$GAS_FEE" -gas-wanted "$GAS_WANTED" \
    -broadcast -chainid "$CHAIN_ID" -remote "$REMOTE" \
    ${home_args[@]+"${home_args[@]}"} "$KEY"
done

cat <<EOF

Deployed. Put this in web/.env.local and in the hosting environment:

  NEXT_PUBLIC_REGISTRY_ONYX=gno.land/r/$NS/gage

Registry on gnoweb: https://onyx.testnets.gno.land/r/$NS/gage
The example claims are Pending until you stake on them:

  export GAGE_REMOTE=$REMOTE GAGE_CHAIN_ID=$CHAIN_ID GAGE_REGISTRY=gno.land/r/$NS/gage
  gage list --state pending
  gage stake <id> --amount 5gnot --blocks 100000 --key $KEY
EOF
