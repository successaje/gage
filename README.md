<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/gage-lockup-horizontal.svg">
    <img src="brand/logo/gage-lockup-horizontal-dark.svg" alt="Gage" width="280">
  </picture>
</p>

<p align="center"><strong>Stake on your code. The chain pays whoever breaks it.</strong></p>

"This code is tested" is a sentence anyone can write. It costs nothing to say,
nothing if it turns out to be wrong, and the person who finds the bug is
usually paid late, after an argument, or not at all.

Gage lets a Gno developer back a claim about their code with GNOT. Anyone who
finds an input that breaks the claim is paid automatically by the chain: no
judge, no committee, no appeal.

A claim is a small Gno function that checks one property, such as "this sort
always returns a sorted permutation" or "transfers never change total supply".
The author deploys it and locks a stake behind it until a block height of
their choosing. Anyone can read the claim's source on chain, test inputs
against it for free, and, on finding one that fails, take the whole pot in a
single transaction. If nobody does before the expiry, the stake goes back and
the claim is recorded as Held, which builds the author's public Standing.

In medieval law a *gage* was the glove a knight threw down as a pledge and a
challenge: I stand behind this, and anyone may try me.

**Live app:** [gage-web.vercel.app](https://gage-web.vercel.app), reading Gno.land mainnet.

**Demo (2 minutes):** [watch on YouTube](https://youtu.be/uPHxqXYsAGY), or the file at
[docs/assets/gage-demo.mp4](docs/assets/gage-demo.mp4). Narrated: the
problem, a tour of the testnet deployment, then a full break on a local chain:
try, commit, reveal, paid.

> **Status:** live on the Onyx testnet (see [Deployments](#deployments)).
> Not audited. See [docs/submission.md](docs/submission.md) for exactly what
> has been verified.

## How it works

```mermaid
sequenceDiagram
  participant A as Author
  participant R as Gage registry (realm)
  participant C as Challenger
  A->>R: deploy a claim realm (it registers itself)
  A->>R: Stake(id, expiry) + GNOT
  C->>R: Try(id, input): free read-only query
  C->>R: Commit(id, hash of input + salt + my address)
  Note over C,R: wait 2 blocks
  C->>R: Reveal(id, input, salt)
  alt the claim fails on the input
    R->>C: the whole pot, in the same transaction
  else nobody breaks it before expiry
    R->>A: Settle: every stake returned, claim is Held
  end
```

1. **Throw down.** Write a claim, deploy it, stake GNOT behind it. Anyone can
   add to the pot of someone else's claim.
2. **Try it.** The claim's source is on chain. Running it on an input is a
   free query.
3. **Break it.** Commit a hash of the breaking input, wait two blocks, reveal.
   The registry runs the claim on the input. If it fails, the pot is yours.
   The wait stops anyone copying your input out of a pending transaction.
4. **Stand.** If the claim reaches its expiry unbroken, every backer gets
   their stake back in full and the author earns Standing: GNOT at stake
   multiplied by the blocks it stayed at stake.

A claim looks like this:

```go
func check(input string) error {
	xs, err := gage.Ints(input)
	if err != nil {
		return nil // not a valid input, so not a counterexample
	}
	out := sorts.Sort(xs)
	for k := 1; k < len(out); k++ {
		if out[k-1] > out[k] {
			return errors.New("output is not in ascending order")
		}
	}
	return nil
}
```

The full example, including the permutation check, is in
[gno/examples/r/sortclaim](gno/examples/r/sortclaim/sortclaim.gno).

## Why this works on Gno

The idea is not new. In 2017 OpenZeppelin's Solidity library included a
bounty contract built on the same principle: a contract exposes an invariant
check, funds sit behind it, and whoever drives the contract into a state that
fails the check claims them. It was later removed from the library and the
pattern did not spread.

Three properties of Gno change the picture:

- **Claims are plain Go.** A property is an ordinary function that any Go
  engineer can read and review in a minute. There is no separate language to
  learn before you can judge what is being promised.
- **The source is on chain.** Gno stores a package's source code, not only a
  compiled artifact. The exact text the author is betting on can be read from
  any node (`vm/qfile`), and it is the first thing every Gage interface shows.
  Nobody has to trust a separately published copy.
- **A claim imports the code it tests.** The claim realm has a normal import
  of the package under test. The two are linked by the chain, at a fixed path,
  for as long as the chain exists. The property lives outside the code it
  checks, so anyone can write a claim about any published package.

Add free read-only execution (try any input before spending anything) and the
loop is short enough to use.

## Quickstart

Requirements: Go 1.25+, Node 24+, and the Gno tools (`gno`, `gnokey`,
`gnodev`) at v1.8.0.

```bash
git clone https://github.com/successaje/gage && cd gage
(cd web && npm install)
make dev
```

`make dev` starts a local chain with every package loaded, stakes on the
example claims, and opens the web app on <http://localhost:3000>. The
registry's own pages are on gnoweb at <http://127.0.0.1:8888/r/gage/gage>.

Break the deliberately buggy example from the terminal:

```bash
make build-cli
export GAGE_MNEMONIC="..."        # for a local chain: the dev key gnodev prints at startup
bin/gage list
bin/gage fuzz 3                   # finds and minimises a counterexample
bin/gage commit 3 -- 0,0          # saves a receipt, then commits the hash
bin/gage reveal 3                 # two blocks later: paid in this transaction
```

(Claim ids depend on load order; `gage list` shows them.)

## CLI

```bash
go install github.com/successaje/gage/cli/gage@latest
```

| Command | What it does |
|---|---|
| `gage list`, `gage status <id>` | read claims |
| `gage try <id> <input>` | run a claim on an input, free |
| `gage fuzz <id>` | download the claim, search for a break locally, minimise it |
| `gage commit <id> <input>` / `gage reveal <id>` | break a claim; salts are kept in local receipt files |
| `gage new <name> --template sort` | scaffold a claim realm |
| `gage stake`, `topup`, `extend`, `settle` | author and sponsor actions |

Full reference: [cli/README.md](cli/README.md).

## Architecture

```
gno/p/gage     claim interface: NewClaim (with a panic guard), Meta, CommitHash
gno/r/gage     registry realm: stakes, commit and reveal, payouts, getters, gnoweb pages, badge
gno/examples   example claims and the code they test, including a buggy sort
cli/gage       the gage command (Go)
web/           the web app (Next.js); reads the chain directly, writes through a wallet
```

There is no backend and no private indexer. The web app and the CLI read the
registry with RPC queries and send transactions signed by the user. More in
[docs/architecture.md](docs/architecture.md); the reasons behind the design
are in [docs/decisions.md](docs/decisions.md), and what we verified about Gno
is in [docs/research.md](docs/research.md).

## Security model, in short

- The registry has **no owner, no admin function, no upgrade path and no
  fee**. Its parameters are constants.
- Claim code runs with the claim realm's authority, never the registry's. It
  gets no handle on the registry's coins or state and cannot re-enter it.
- A panic in a claim counts as a break (unless the claim visibly opts out).
- A break pays the whole pot; a held claim returns every stake exactly. No
  division, so no rounding. Tests check balances before and after.
- What it cannot do: stop someone publishing a claim that can never fail, or
  one that is too expensive to break. The defence is that the source is
  always in front of you. **Read a claim before you back it or attack it.**

The full threat model, including known limits and how to report a
vulnerability, is in [SECURITY.md](SECURITY.md).

## Deployments

| Network | Registry | gnoweb |
|---|---|---|
| Onyx testnet (`onyx-1`) | `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage` | [open](https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage) |
| Mainnet (`gnoland-1`) | `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage` | [open](https://gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage) |

Example claims deployed by the maintainers are titled "Example: ...".

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). `make test` and `make lint` should
pass before a pull request.

## Licence

[Apache License 2.0](LICENSE).

Gage is an independent project. **Not affiliated with Gno.land.**
