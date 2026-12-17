# gage CLI

The command-line client for [Gage](../README.md): read claims, test inputs for
free, fuzz a claim on your own machine, and break it for the pot.

## Install

```bash
go install github.com/successaje/gage/cli/gage@latest
# or, from a checkout:
cd cli/gage && go build -o ../../bin/gage .
```

Needs Go 1.25 or newer. `gage fuzz` and `gage try --local` also need the
[`gno`](https://docs.gno.land) binary on your `PATH`.

## Configuration

Every command takes these flags. Each has an environment variable.

| Flag | Environment | Default | Meaning |
|---|---|---|---|
| `--network` | `GAGE_NETWORK` | `local` | `local`, `onyx` or `mainnet`: sets the three settings below together |
| `--remote` | `GAGE_REMOTE` | `http://127.0.0.1:26657` | RPC endpoint |
| `--chain-id` | `GAGE_CHAIN_ID` | `dev` | chain id |
| `--registry` | `GAGE_REGISTRY` | `gno.land/r/gage/gage` | registry realm path |
| `--key` | `GAGE_KEY` | | gnokey key name or address to sign with |
| `--home` | `GAGE_KEY_HOME` | gnokey's own | gnokey home directory |
| `--gas-wanted` | | `30000000` | gas limit per transaction |
| `--gas-fee` | | `100000ugnot` | fee per transaction, paid in full |

Signing: pass `--key <name>` for a key made with `gnokey add`. The password is
read from `GAGE_PASSWORD`, or asked for without echo. Alternatively set
`GAGE_MNEMONIC` to sign from memory. Secrets are never printed or stored.

Reading (`status`, `list`, `try`, `fuzz`) needs no key:

```bash
gage list --network mainnet
gage try 2 2,2 --network mainnet
```

A flag given after `--network` overrides that one setting.

Flags may come before or after arguments. Put `--` before an input that starts
with a dash: `gage try 3 -- -1,5`.

Receipts and the fuzz cache live in `~/.gage` (`GAGE_HOME` to change it).
Colour is used only on a terminal and never when `NO_COLOR` is set.

## Commands

### Look

```bash
gage list                    # every staked claim, newest first
gage list --state open       # open | expiring | broken | held | pending
gage status 3                # one claim in full
```

### Try an input (free)

```bash
gage try 3 3,1,2             # holds
gage try 3 2,2               # BROKEN  output has a different length than the input
gage try 3 --local 2,2       # same, but run on this machine with `gno test`
```

A try is a read-only query. It costs nothing and leaves no trace on chain.

### Fuzz

```bash
gage fuzz 3                          # download the claim and search for a break
gage fuzz 3 --runs 20000 --seed 7    # more inputs; a seed makes the run repeatable
gage fuzz 3 --gen pair               # ints | pair | ops | lines | text
gage fuzz --dir ./myclaim            # fuzz a claim you have not deployed yet
```

`gage fuzz <id>` downloads the claim realm and the packages it imports from
the chain into `~/.gage/cache/<chain-id>/`, then runs batches of generated
inputs through the same guarded check the registry uses (`--func` names the
check function; the default is `check`). The generator is guessed from the
claim's input format unless you pass `--gen`. When an input breaks the claim,
it is minimised and printed with the commands to reproduce it and to claim the
pot:

```
BROKEN after 1 inputs
  found      "10,100,10,-6491492427730831313,100,…"
  minimised  "0,0"
  reason     output has a different length than the input
  on chain   confirmed by a free query: the deployed claim fails on it too

Reproduce:
  gage try 3 -- 0,0
Claim the pot (25 GNOT):
  gage commit 3 -- 0,0
```

Finding nothing is evidence, not proof.

### Break a claim

```bash
gage commit 3 2,2     # 1. commit to the input (only its hash goes on chain)
gage receipts         # 2. see when the reveal opens
gage reveal 3         # 3. reveal; if the claim fails you are paid in that transaction
```

`commit` generates a random salt and writes a **receipt** to
`~/.gage/receipts/<chain-id>/<claim>-<hash8>.json` *before* it sends anything.
Keep that file: without its salt the commit can never be revealed.
`reveal` uses your receipt for the claim (or `--receipt <file>`), and tells
you in plain words if it is too early or too late.

A reveal that does not break the claim costs only the transaction fee and is
recorded on the claim as a failed attempt.

### Receipt format

The web app imports and exports the same file.

```json
{
  "version": 1,
  "chainId": "dev",
  "registry": "gno.land/r/gage/gage",
  "claimId": 7,
  "input": "3,1,2",
  "salt": "0123456789abcdef0123456789abcdef",
  "hash": "…64 hex characters…",
  "challenger": "g1…",
  "commitHeight": 123,
  "createdAt": "2026-12-05T08:00:00Z"
}
```

- `hash` is the hex SHA-256 of
  `gage/v1|<len(input)>:<input>|<len(salt)>:<salt>|<len(challenger)>:<challenger>|<claimId>`
  (lengths in bytes, decimal). A receipt whose hash does not match its other
  fields is refused.
- `salt` is at least 16 characters; the CLI generates 32 hex characters.
- `commitHeight` is `0` until the commit transaction is in a block.
- `createdAt` is RFC 3339, UTC.

### Author a claim

```bash
gage new mysortclaim --template sort --namespace alice \
  --target gno.land/p/alice/mysort --author g1…        # scaffold a claim realm
gage fuzz --dir ./mysortclaim                           # attack it yourself first
gage stake 12 --amount 5gnot --blocks 100000            # open it (author only)
gage extend 12 --expiry 250000                          # move the expiry later
```

Templates: `sort`, `roundtrip`, `invariant`, `blank`. `--registry-ns` sets the
namespace the Gage packages are deployed under (default `gage`). The generated
check assumes a function name in your package (for example `Sort`); edit it to
fit your code.

Amounts are GNOT: `5gnot`, `2.5gnot`, or exact `1500000ugnot`.

### Back and settle

```bash
gage topup 3 --amount 10gnot    # sponsor someone's claim
gage settle 5                   # after expiry: return every stake, mark it Held
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | success; for `try` and `fuzz`: the claim holds |
| 1 | error (chain, key, transaction refused) |
| 2 | bad arguments |
| 3 | `try` or `fuzz`: the input breaks the claim |

## Tests

```bash
go test .                                       # unit tests
go test -tags integration -run Gnodev -v .      # full break against a private gnodev
```

The integration test starts its own `gnodev` on port 36657 (`GAGE_IT_PORT` to
change it), uses gnodev's public development key, and stops the node it
started.
