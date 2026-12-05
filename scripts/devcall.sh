#!/usr/bin/env bash
# Development helper: call a registry function on the local gnodev chain with
# the public gnodev test key. Usage: devcall.sh Func [-send 5000000ugnot] args...
set -euo pipefail
cd "$(dirname "$0")/.."
f=$1; shift
extra=()
if [ "${1:-}" = "-send" ]; then extra+=(-send "$2"); shift 2; fi
for a in "$@"; do extra+=(-args "$a"); done
echo | gnokey maketx call -pkgpath "${GAGE_REGISTRY:-gno.land/r/gage/gage}" -func "$f" "${extra[@]}" \
  -gas-fee 1000000ugnot -gas-wanted 50000000 -broadcast -chainid dev \
  -remote "${GAGE_REMOTE:-127.0.0.1:26657}" -insecure-password-stdin -home .gnohome "${GAGE_KEY:-test1}" 2>&1 | grep -v rthc
