# Decisions

Short records of the choices that shaped Gage: the context, what we decided,
and what follows from it. "Research N" refers to section N of
[research.md](research.md). Where a decision departs from the original
product brief, it says so.

## 1. A claim is a guarded closure, and the registry keeps its own copy

**Context.** The registry has to run code written by strangers and treat a
panic in that code as a break. A panic that crosses a realm boundary aborts
the transaction and cannot be recovered by the caller (Research 3). So the
registry cannot simply call a function declared in a claim realm inside a
`defer`/`recover`.

**Decision.** A claim is built with `gage.NewClaim(check, meta)` from the pure
package `p/gage`. `NewClaim` wraps the check in a closure that does the
`defer`/`recover` and returns a `Result`. Because a closure runs with the
authority of the realm that created it (Research 2, borrow rule 3), the guard
and the check run together inside the claim realm. The panic never crosses a
boundary and the guard catches it. The `Claim` type has only unexported
fields, so a usable one cannot be built any other way, and `Register` rejects
a zero value.

The registry stores the `Claim` *value* it received, not a pointer into the
claim realm.

**Consequences.**
- Panics in the check, and in pure (`/p/`) code the check calls, become
  breaks. This is tested in `gno/p/gage/gage_test.gno` and, across real realm
  boundaries, in `gno/tests/evil`.
- A claim realm that later replaces its own variable (`claim = NewClaim(other)`)
  changes nothing in the registry. `gno/tests/evil` tests this swap.
- Two failures still abort instead of counting as breaks: running out of gas,
  and a panic raised inside *another realm* that the check calls. See
  decision 3.

## 2. A claim realm registers in `init`; the author opens it with `Stake`

**Context.** People must be able to read exactly what the author is betting
on. The registry cannot inspect a function value, so it needs another anchor
for "this is the claim's source".

**Decision.** `Register` must be called by a deployed realm, and the calling
realm's package path is recorded as the claim's source. Scripts
(`maketx run`) and users cannot register, because their code is not readable
with `vm/qfile`. A realm can register one claim. The template registers from
`func init(cur realm)`, so deploying the realm is the registration.

The claim realm names its author in an explicit `const Author`. The claim
stays `Pending` until that address calls `Stake` with at least `MinStake`
attached.

**Consequences.**
- Throwing down a claim is two signed transactions: deploy, then stake.
- Naming someone else as author does nothing to them: a Pending claim is not
  listed, cannot be committed against, and only the named address can open it.
- The source shown in every interface is the registrant realm's files plus
  whatever it imports, all readable from the chain (Research 6).
- We first tried reading the deployer from `cur.Previous()` in `init`. It is
  empty under `gno test`, so claims could not be unit tested. The constant is
  also easier to read in the source.

## 3. Panics count as breaks, with a documented opt-out and two limits

**Context.** Go fuzzing treats a panic as a failure. The brief asks for the
same, with an explicit opt-out.

**Decision.** The guard from decision 1 reports a panic as `Broken` with the
panic message as the reason. `gage.NewClaim(check, meta, gage.PanicsPass)`
opts out: a panic then counts as "holds". The flag is stored with the claim
and shown by the registry page, the CLI and the web app.

**Consequences.**
- Out of gas is not a panic the VM lets anyone catch. A check that exhausts
  gas on its breaking inputs cannot be broken on chain. See decision 8.
- If the check calls a function in another realm and that function panics,
  the panic crosses a boundary on its way back and aborts the transaction.
  Claims that test pure packages are not affected. Claims that read another
  realm's state should not rely on panics to signal a violation.

## 4. The first valid reveal to be included wins

**Context.** The brief asks for commit and reveal, with "the first valid
reveal (ordered by commit height, then reveal height) wins". It also asks for
the pot to be paid in the same transaction as the reveal.

**Decision.** A reveal is valid from `RevealDelay` blocks after its commit
until `RevealWindow` blocks later. The first valid reveal that fails the claim
is paid at once and closes the claim. Order is transaction inclusion order.
Commit height gives no priority.

**Why not commit-height priority.** Honouring an earlier commit over a later
reveal means the registry cannot pay when a reveal arrives. It has to wait
until every earlier commit has revealed or expired, then pay in a later
transaction. That breaks "paid in the same transaction", adds a settlement
step, and hands a griefer a tool: keep a junk commit open ahead of everyone
and every real break waits out its window.

**What the delay already gives.** The attack commit and reveal exists to stop
is copying a winning input out of a pending reveal. A copier would need their
own commit of that input, bound to their own address, already at least
`RevealDelay` blocks old. They cannot have one without knowing the input in
advance. Two people who find the same bug independently race to reveal, which
is the same race any first-come bounty has.

**Consequences.** `TestFirstValidRevealWins` pins this behaviour. The commit
hash binds the challenger's address and the claim id, so a copied hash is
useless too.

## 5. Refunds are exact amounts; there is no fee and no rounding

**Context.** The brief asks that payouts and proportional refunds conserve
every ugnot.

**Decision.** The registry takes no fee. A break pays the whole pot to the
challenger. `Settle` returns to each backer exactly the amount that backer put
in. Since nothing is divided, nothing is rounded.

`Settle` sends all refunds in one transaction, so a claim can have at most
`MaxBackers` (64) distinct backers. Further top-ups from an existing backer
add to that backer's amount.

**Consequences.** `Settle` panics if the refunds do not add up to the pot, and
two property-style tests (`TestRefundsConserveEveryUgnot`,
`TestBreakConservesEveryUgnot`) check balances before and after for mixed
amounts. `Solvency()` lets anyone compare what the realm holds with what it
owes.

## 6. Settle waits for the last pending commit

**Context.** A challenger who commits just before expiry needs time to reveal.

**Decision.** Commits are accepted until the expiry block. `Settle` succeeds
only when the expiry has passed and the reveal window of the latest
still-pending commit has closed. A commit that was revealed and held stops
holding `Settle` back.

**Consequences.** Settlement can be delayed by at most
`RevealDelay + RevealWindow` blocks past expiry, once, because no commit is
accepted after expiry. A reveal after expiry is valid as long as it is inside
its own window.

## 7. Standing is GNOT·blocks, accrued per segment

**Context.** The brief defines Standing as the sum over Held claims of stake
times blocks held, and asks for something simple and recomputable. Pots change
when sponsors top up.

**Decision.** Each claim accrues `pot × blocks` between pot changes, from the
block it opened to its expiry. Each segment is floored to whole GNOT·blocks:

```
stakeBlocks(ugnot, blocks) = (ugnot / 1e6) * blocks + (ugnot % 1e6) * blocks / 1e6
```

The split multiplication cannot overflow `int64` for any amount of GNOT that
can exist and any allowed duration (tested at 10^9 GNOT for `MaxDuration`).
When the claim is settled as Held, the total is credited to the author. A
broken claim earns nothing. Sponsors' GNOT counts towards the author's
Standing: other people risking money on a claim is part of the signal.

**Consequences.** Standing can be recomputed from the `GageStake`,
`GageTopUp`, `GageExtend` and `GageHeld` events. Settling late earns nothing
extra, because accrual stops at the expiry.

## 8. Gas cannot be metered in the realm, so the interfaces flag it

**Context.** A claim whose breaking inputs run out of gas is effectively
unbreakable. Realm code cannot read or limit gas (Research 8).

**Decision.** The registry does not try to enforce a gas budget. Inputs are
capped at 4,096 bytes (`gage.MaxInput`). Cost is made visible instead of
enforced: a try is a free query that runs the same check, so a check that is
too heavy shows up as a query that fails with an out-of-gas error instead of
returning a result, and a reveal can be dry-run with
`gnokey maketx call -simulate only` to read its gas before paying for it. The
web app's try-it console flags an input whose query runs out of gas
("Suspicious: the check ran out of gas") and explains that such an input
cannot be proven on chain. It does not show a gas number for a claim: a query
does not report the gas it used, and we did not find a way to measure a check
without a signed transaction.

**Consequences.** This is transparency, not prevention. It is listed as a
known limit in `SECURITY.md`.

## 9. Getters return JSON, and the registry keeps its own activity log

**Context.** There is no event subscription over RPC (Research 7), and we did
not want the basic pages to depend on a private indexer.

**Decision.** Every read the web app needs is a non-crossing function that
returns a JSON string, called with `vm/qeval`. The registry also appends each
action to an in-realm activity list (`ListActivity`, `ClaimActivity`) in
addition to emitting chain events.

**Consequences.** The site and the CLI work against any RPC node with no
backend. Leaderboards sort in the query, which is fine at the current scale;
if history grows large, an indexer on `gnolang/tx-indexer` can take over the
feed and the Hall without any change to the realm.

## 10. Parameters are constants; there is no owner

**Context.** An admin key over a contract that holds other people's stakes is
a risk in itself.

**Decision.** No owner, no admin function, no upgrade path, no fee. The
parameters are compile-time constants:

| Constant | Value | Meaning |
|---|---|---|
| `MinStake` | 1,000,000 ugnot | smallest first stake and smallest top-up |
| `MinDuration` | 30 blocks | shortest time to expiry |
| `MaxDuration` | 20,000,000 blocks | longest time to expiry |
| `RevealDelay` | 2 blocks | wait between commit and reveal |
| `RevealWindow` | 300 blocks | how long a reveal stays possible |
| `ExpiringWindow` | 600 blocks | display hint for "expiring" |
| `MaxBackers` | 64 | distinct backers per claim |
| `MaxLiveCommits` | 8 | pending commits per challenger per claim |

**Consequences.** Changing a parameter means deploying a new registry at a
new path. Existing claims stay where they are.

## 11. The web app has a local development wallet

**Context.** End-to-end tests have to sign transactions, and a browser
extension cannot be driven reliably in CI.

**Decision.** On the local chain only (`chain id dev`), the app offers a
wallet that signs in the browser with gnodev's public development key
(Research 11, 14). On every other network the only wallet is Adena.

**Consequences.** The whole break flow is testable with Playwright against
gnodev. The key is public and funds nothing outside a local chain.

## 12. Namespaces

**Context.** Packages can only be deployed under a namespace the deployer
controls (Research 10).

**Decision.** In the repository and on gnodev the paths are
`gno.land/p/gage/gage`, `gno.land/r/gage/gage` and
`gno.land/{p,r}/gage/examples/*`. `scripts/deploy-testnet.sh` copies the
packages, rewrites the `gage` namespace segment to the deploying key's
address, sets the example claims' `Author` to that address, and deploys in
dependency order.

**Consequences.** The registry path differs per network. The web app reads it
from `NEXT_PUBLIC_REGISTRY_ONYX`, and the CLI from `--registry`.

## 13. Mainnet parks new packages

**Context.** The deploy to `gnoland-1` on 2026-12-17 returned success for all
12 `addpkg` transactions, charged only the gas fee (0.1 GNOT each) and no
storage deposit, and left nothing visible to `vm/qfile`, `vm/qpaths` or
gnoweb. The chain parameter `vm:p:code_submission_policy` is `inert`: a
submitted package is stored aside and becomes importable and callable only
when an address in `vm:p:pkg_approvers` enables it. Onyx reports the same
policy, and packages there went live without any step on our side.

**Decision.** Nothing to change in the code. `scripts/deploy-mainnet.sh` wraps
the testnet script with the mainnet endpoint and the minimum fee; the script
now skips packages that are already live and prints the balance before each
one. Parked packages are listed with
`gnokey query vm/qinertpaths -data "gno.land/r/<address>" -remote https://rpc.gno.land:443`.

**Consequences.** The mainnet registry could not be staked on, or shown in the
web app, until it was enabled. An approver enabled the registry and four of the
five examples about three hours after submission; the storage deposit (about
15 GNOT) was charged at that point, not at submission. The deploy script checks `vm/qinertpaths` as well as
`vm/qfile`, so running it again before approval submits nothing twice. The web
app enables mainnet now that the registry is live.

## 14. Fixes after deployment stay on `main` until a new registry version

**Context.** A review on 2026-12-17, after the mainnet deployment, found two
design flaws in the registry. An author could extend a claim's expiry again
and again, because the limit was counted from the current block, which locks
a sponsor's top-up for as long as the author likes. And `Commit` refused any
hash already committed on the claim, so someone who copied a pending hash
could block its owner even though the copy was useless to them. Neither lets
anyone take the pot.

A realm's code cannot be replaced at its path, and a new package on mainnet
waits for an approver (decision 13), so a fixed registry could not be live
before the submission deadline.

**Decision.** Fix both on `main` with tests, tag the deployed code as
`v0.1.0`, and say plainly which is which. The fixed registry will be deployed
at a new path (`.../gage/v2`) rather than patched in place, and claims will be
free to register with either.

**Consequences.** The source in this repository's `main` branch is two small
changes ahead of the source on chain. The chain is the authority for what the
deployed registry does: read it with `vm/qfile`, or check out `v0.1.0`.
Until v2 is live, a sponsor of a claim on the deployed registry should assume
the author can extend it, and a challenger whose commit is refused as a
duplicate should commit again with a new salt. `SECURITY.md` lists both.
