<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/gage-lockup-horizontal.svg">
    <img src="brand/logo/gage-lockup-horizontal-dark.svg" alt="Gage" width="280">
  </picture>
</p>

<p align="center"><strong>Stake on your code. The chain pays whoever breaks it.</strong></p>

<p align="center">
  <a href="https://gage-web.vercel.app"><strong>Live app</strong></a> ·
  <a href="https://youtu.be/uPHxqXYsAGY"><strong>2-minute demo</strong></a> ·
  <a href="https://gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage"><strong>Mainnet registry</strong></a> ·
  <a href="#quickstart"><strong>Quickstart</strong></a>
</p>

<p align="center">
  <a href="https://gage-web.vercel.app"><img src="docs/assets/screens/landing.jpg" alt="The Gage web app: stake on your code, the chain pays whoever breaks it" width="860"></a>
</p>

## The problem

"It's tested. It works." Anyone can write that sentence. It costs nothing to
say and nothing if it turns out to be wrong. The person who finds the bug is
usually paid late, after an argument, or not at all.

## What Gage does

Gage lets a Gno developer put money behind the sentence. You back a claim
about your code with GNOT. Anyone who finds an input that breaks the claim is
paid the whole pot by the chain, in the same transaction: no judge, no
committee, no appeal.

A claim is a small Gno function that checks one property, such as "this sort
always returns a sorted permutation" or "transfers never change total supply".
The author deploys it and locks a stake behind it until a block height of
their choosing. Anyone can read the claim's source on chain and test inputs
against it for free. If nobody breaks it before the expiry, every stake goes
back in full and the claim is recorded as Held, which builds the author's
public Standing.

In medieval law a *gage* was the glove a knight threw down as a pledge and a
challenge: I stand behind this, and anyone may try me.

## Who it is for

- **Library authors** who want users to trust a package before it has a
  track record. A stake that has stood for a month says more than a badge.
- **Teams about to ship a realm** that will hold other people's money. Put a
  bounty on the one property that must never fail, and let the chain pay it.
- **Bug hunters.** Trying an input is free and needs no wallet. Find one that
  breaks a claim and the pot is yours, with nobody to convince.
- **Anyone choosing a dependency.** A claim shows what the author promises,
  how much is behind it, and how long it has held.

## See it

| Every claim, with what is at stake | A free try that breaks a claim |
| --- | --- |
| [![Explore claims on mainnet](docs/assets/screens/explore.jpg)](https://gage-web.vercel.app/claims) | [![The input 2,2 breaks the example quicksort claim](docs/assets/screens/claim-broken.jpg)](https://gage-web.vercel.app/claims/2) |

Both screenshots are the hosted app reading Gno.land mainnet. The claims
shown are examples we deployed and staked ourselves, and are labelled Example
in the app. Try it: open the
[quicksort claim](https://gage-web.vercel.app/claims/2) and enter `2,2`.

<p align="center">
  <a href="https://youtu.be/uPHxqXYsAGY"><img src="docs/assets/screens/video-poster.jpg" alt="Watch the 2-minute demo on YouTube" width="640"></a><br>
  <a href="https://youtu.be/uPHxqXYsAGY">Watch the 2-minute narrated demo</a>: the problem, a tour of the
  deployment, then a full break on a local chain (try, commit, reveal, paid).
  The file is also at <a href="docs/assets/gage-demo.mp4">docs/assets/gage-demo.mp4</a>.
</p>

> **Status:** live on Gno.land mainnet and on the Onyx testnet (see
> [Deployments](#deployments)). Not audited. See
> [docs/submission.md](docs/submission.md) for exactly what has been verified.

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

## Try a mainnet claim from your terminal

No key and no GNOT needed to read or to try an input:

```bash
go install github.com/successaje/gage/cli/gage@latest
gage list --network mainnet
gage try 2 2,2 --network mainnet     # BROKEN: output has a different length than the input
gage fuzz 2 --network mainnet        # finds and minimises a break by itself (needs the gno binary)
```

Claim 2 is the deliberately buggy quicksort, and the 8 GNOT behind it are
real. With a funded `gnokey` key, the registry pays whoever gets there first:

```bash
gage commit 2 --network mainnet --key <your key> -- 2,2
gage reveal 2 --network mainnet --key <your key>     # two blocks later
```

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
| Mainnet (`gnoland-1`) | `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage` | [open](https://gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage) |
| Onyx testnet (`onyx-1`) | `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage` | [open](https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage) |

Web app: [gage-web.vercel.app](https://gage-web.vercel.app), mainnet by
default, with the testnet available in Settings.

On mainnet, four example claims are open with 22 GNOT at stake. A fifth
example (kv) is deployed but was still waiting for a package approver when
this was written. Example claims deployed by the maintainers are titled
"Example: ...".

### Proof on mainnet

Every row is a transaction on `gnoland-1` that anyone can open.

| What happened | Block | Transaction |
|---|---|---|
| Claim #1 (ledger) enabled by a package approver, which registered it | `2355339` | [`46E0C05575D9…`](https://rpc.gno.land/tx?hash=0x46E0C05575D9574B0A9D24C34CB08B710C3C8A987AFDCA108AF4C314BC43290D) |
| Claim #2 (quicksort) enabled and registered | `2355340` | [`9BC030CD157E…`](https://rpc.gno.land/tx?hash=0x9BC030CD157E70F77E91DFFB8E64D9832367B18CF0B9577135194059208FF590) |
| Claim #3 (safemath) enabled and registered | `2355341` | [`AEBC8D462EBB…`](https://rpc.gno.land/tx?hash=0xAEBC8D462EBBE758F567B060B4904F1C7BCCF3A71255FBCC5FD2B46D5116F0B8) |
| Claim #4 (sort) enabled and registered | `2355342` | [`A350E5775936…`](https://rpc.gno.land/tx?hash=0xA350E57759365BFACC2D9B25C92C261A10CA931119416DC589ED8FC0BA9F8A1A) |
| Staked 8 GNOT behind claim #2 (quicksort, has a planted bug) | `2355602` | [`6A1130E47C59…`](https://rpc.gno.land/tx?hash=0x6A1130E47C595AB863433969BADC56E39F1B4DFF4C55C3635F24B10DE84E8983) |
| Staked 6 GNOT behind claim #4 (sort) | `2355605` | [`E681420DD58D…`](https://rpc.gno.land/tx?hash=0xE681420DD58DBD4A01803444E1DC560BAD6C82D7DD6C0B96EEE49B249A2F18E7) |
| Staked 4 GNOT behind claim #1 (ledger) | `2355607` | [`8A27BCDA7F05…`](https://rpc.gno.land/tx?hash=0x8A27BCDA7F056AFAEB26B2CC638579C63C7FD9CCB23401B2CB43CE0BEFA172DB) |
| Staked 4 GNOT behind claim #3 (safemath) | `2355609` | [`ED2B646C7A17…`](https://rpc.gno.land/tx?hash=0xED2B646C7A1752E2F0DCD90358F133708DAE402624F079B404D6EBF8B246C469) |

Each stake transaction carries a `bank.TransferEvent` from the author to the
registry and a `GageStake` event with the claim, amount and expiry. The
registry holds exactly what it owes, which you can check without a wallet:

```sh
gnokey query vm/qeval -remote https://rpc.gno.land:443 \
  -data 'gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage.Solvency()'
gnokey query bank/balances/g1hs4kuwvsqx5rspm4y9engmvdwmzzmgy3x4eu4q \
  -remote https://rpc.gno.land:443
```

The first prints what the registry owes and holds; the second is its
account on chain. Both read 22 GNOT.

### A full break on the Onyx testnet

On December 18, 2026 the buggy quicksort example (claim #1 on `onyx-1`) was
broken with the input `2,2` using the `gage` CLI. The challenger was the
deployer key breaking its own example claim, so this shows the mechanism on a
public chain, not an outside user.

| Step | Block | Transaction |
|---|---|---|
| Commit: only the hash is published (`GageCommit`) | `1946699` | [`25C4F45697ED…`](https://rpc.onyx.testnets.gno.land/tx?hash=0x25C4F45697ED31DE5C284A929FD9E6995184B3444F187D54BA4E19FD2BC4D6EC) |
| Reveal: the claim fails and the registry pays 10 GNOT in the same transaction (`GageBreak`) | `1946723` | [`D2B4B56098C6…`](https://rpc.onyx.testnets.gno.land/tx?hash=0xD2B4B56098C66A2FC2237A114552A91FBB501F0B4D9A8A8320CAAF146A574FA4) |

The reveal transaction carries a `bank.TransferEvent` of `10000000ugnot` from
the registry (`g1hs4kuwvsqx5rspm4y9engmvdwmzzmgy3x4eu4q`) to the challenger,
with the reason "output has a different length than the input". The
registry's locked total fell from 31 to 21 GNOT and its balance matched.

No claim has been broken on mainnet yet. The first break there is open to
anyone: claim #2 fails on the input `2,2`.

The deployed registry is the code tagged
[`v0.1.0`](https://github.com/successaje/gage/releases/tag/v0.1.0). `main`
is two small registry fixes ahead of it, found by a review after deployment;
they are listed in [SECURITY.md](SECURITY.md#11-known-issues-in-the-deployed-registry-v010)
and will ship as a new registry version.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). `make test` and `make lint` should
pass before a pull request.

## Licence

[Apache License 2.0](LICENSE).

Gage is an independent project. **Not affiliated with Gno.land.**
