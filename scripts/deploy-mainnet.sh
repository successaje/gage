#!/usr/bin/env bash
# Deploys the Gage packages and example claims to Gno.land mainnet.
#
#   KEY=<gnokey key name> scripts/deploy-mainnet.sh
#
# Mainnet paths are permanent and the GNOT spent is real. Packages already on
# chain are skipped, so the script can be run again after a failure. It stops
# before a package if the balance falls below MIN_BALANCE (default 15 GNOT),
# which keeps a reserve to stake on the example claims.
set -euo pipefail
cd "$(dirname "$0")/.."

export REMOTE="${REMOTE:-https://rpc.gno.land:443}"
export CHAIN_ID="${CHAIN_ID:-gnoland-1}"
export GNOWEB="${GNOWEB:-https://gno.land}"
# Mainnet asks 1ugnot per 1000 gas: this is exactly that for the gas wanted.
export GAS_FEE="${GAS_FEE:-100000ugnot}"
export MIN_BALANCE="${MIN_BALANCE:-15000000}"

exec scripts/deploy-testnet.sh
