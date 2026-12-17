# Security

Gage holds other people's GNOT and runs code written by strangers. This file
says what the registry defends against, how, and what it does not defend
against. The design reasons are in [docs/decisions.md](docs/decisions.md).

## Reporting a vulnerability

If you find a way to take, lock or misdirect funds held by the registry, or
to make it record something false, please report it privately: open the
repository's **Security** tab and choose **Report a vulnerability** (GitHub
private vulnerability reporting). Do not open a public issue for it.

A claim that is merely misleading (it can never fail, or its check depends on
hidden state) is not a vulnerability in the registry. Use the "Claim report"
issue template for those.

Nothing is deployed on a public network yet. There is no bug bounty for the
registry itself at this time.

## What the registry is

- One realm, `r/gage`, with no owner, no admin function, no upgrade path and
  no fee. Its parameters are constants.
- It holds the pots of Open claims and nothing else. `Solvency()` reports its
  balance next to the sum it owes.
- It has seven state-changing entry points: `Register`, `Stake`, `TopUp`,
  `ExtendExpiry`, `Commit`, `Reveal`, `Settle`. Everything else is read-only.

## Threats and defences

### 1. Running untrusted claim code

The registry calls a function supplied by a stranger. That function must not
be able to touch the registry's state or coins.

- **Authority.** Code declared in a claim realm always runs with that realm's
  authority, never the registry's (Gno's declaring-realm rule). The guard
  around it is a closure created in the claim realm, so it runs with the
  claim realm's authority too. Nothing in the call gives claim code a
  reference to registry state: the only argument is the input string.
- **Coins.** Spending the registry's coins needs the registry's `cur` realm
  value. The check receives none, and realm values cannot be stored, so a
  claim realm cannot have kept one from `Register`.
- **Re-entrancy.** A check is a plain function with no `cur`, so it cannot
  make a cross call into `Stake`, `Reveal`, `Settle` or any other entry point.
  As a second layer, the registry sets a `running` flag while a check executes
  in `Reveal`, and every entry point refuses to run while it is set. A check
  may call the read-only getters; that is harmless.
- **Swapping the check.** The registry stores its own copy of the claim value
  at registration. A claim realm that reassigns its own variable afterwards
  changes nothing. Tested in `gno/tests/evil`.
- **Forged claims.** `gage.Claim` has only unexported fields. A usable value
  can only come from `gage.NewClaim`, and `Register` rejects the zero value.
- **Effects before transfers.** In `Reveal` and `Settle`, all state is updated
  before any coins are sent.
- **Author-supplied text.** Titles and descriptions are escaped before they
  are placed in the Markdown that gnoweb renders, so they cannot inject links,
  images, HTML or table cells.

### 2. Panics

A panic in the check, or in pure code the check calls, is caught by the guard
and counts as a break, unless the claim was built with `gage.PanicsPass`. That
flag is stored and displayed.

Two failures are **not** breaks, because the Gno VM aborts the whole
transaction and nothing can catch it:

- running out of gas;
- a panic raised inside another realm that the check calls into.

### 3. Gas griefing

A claim whose breaking inputs exhaust gas cannot be broken on chain. Realm
code cannot read or limit gas in Gno, so the registry cannot enforce a budget.

What exists instead: inputs are capped at 4,096 bytes; a try is a free query
that runs the same check, so an expensive check is visible before anyone
spends anything; and a reveal can be simulated to read its gas. Treat a claim
whose try fails with an out-of-gas error as suspicious: it may be unbreakable
by gas. This is a known limit, mitigated by transparency only.

### 4. Vacuous claims

A check that can never return an error is worthless, and the registry cannot
tell. The defence is that nothing is hidden:

- the claim's source is on chain and is the first thing each interface shows;
- the author must fill in "What would break this?" (`Meta.WhatBreaks` is
  required);
- anyone can file a public claim report.

The same applies to checks that read mutable state, the caller, the block
height or the time. They are legal, and they are visible in the source.
`gno/tests/evil` demonstrates a check whose result depends on state the
author can flip.

### 5. Copying a break from the mempool

A challenger commits `sha256("gage/v1" | input | salt | challenger | claimID)`
with length-prefixed fields, then reveals at least `RevealDelay` (2) blocks
later. Someone who sees the reveal cannot use it: the hash binds the
challenger's address, so they would need their own commit of the same input,
made before they could have known it. A hash that is already committed cannot
be committed again. Salts shorter than 16 characters are refused.

The first valid reveal to be included wins. Commit height gives no priority;
see decision 4 for why.

### 6. Settling out from under a challenger

Commits are accepted until the expiry block. `Settle` is refused until the
expiry has passed **and** the reveal window of the last pending commit has
closed. There is no early withdrawal for anyone, and an author can only move
the expiry later.

### 7. Self-breaking

An author may break their own claim. They get their own stake back (and any
sponsors' stakes, which is the risk a sponsor takes), the claim is recorded as
Broken against the author, and it earns no Standing. Sponsors should read the
claim before backing it.

### 8. Payment spoofing

`Stake` and `TopUp` require a direct user call (`IsUserCall`) and read the
coins attached to that transaction. A script or wrapper realm, which could
keep the coins and still present the same envelope, is refused. Only `ugnot`
is accepted, and at least `MinStake`.

### 9. Rounding and dust

There is none. The registry takes no fee, a break pays the whole pot, and
`Settle` returns to each backer exactly what that backer put in. `Settle`
aborts if the refunds do not sum to the pot. Property-style tests check
balances before and after for mixed backers and amounts, for both paths.

Standing uses floor division, but Standing is a score, not money.

### 10. Storage and spam

- One claim per realm, at most 64 distinct backers per claim, at most 8
  pending commits per challenger per claim, top-ups of at least 1 GNOT.
- On Gno the caller of a transaction pays a storage deposit for the bytes it
  adds, so filling the registry with junk costs the spammer.
- The activity log and commit lists grow without bound. Getters page through
  them. Every transaction that appends to them pays for it, so at large scale
  this becomes a cost and liveness limit as well. The planned fix is to key
  them in `avl.Tree` and drop the on-chain log in favour of the events the
  registry already emits (see `docs/roadmap.md`).

### 11. Known issues in the deployed registry (v0.1.0)

Found by review after deployment, fixed on `main`, not yet on chain (a realm
cannot be replaced at its path; see decision 14). Neither lets anyone take a
pot.

- **An author can extend a claim repeatedly.** In v0.1.0 the limit on
  `ExtendExpiry` is counted from the current block. A sponsor's top-up
  therefore stays locked for as long as the author keeps extending. On `main`
  the limit is fixed at `openedHeight + MaxDuration`. Until that is deployed:
  sponsor only claims whose author you trust to let them expire.
- **A copied commit hash blocks its owner.** In v0.1.0 `Commit` refuses a
  hash that anyone has already committed on the claim. The copier cannot
  reveal it, because the hash includes the challenger's address, but the
  owner's transaction fails. Committing again with a new salt works. On
  `main` duplicates are refused per challenger only.

## Out of scope

- The correctness of any claim, and of the code a claim tests.
- The Gno VM, the chain, wallets and RPC nodes.
- Loss of a salt. A commit cannot be revealed without it. The CLI and the web
  app both save a receipt before they broadcast the commit.

## Status

The contracts have not been audited by a third party. They have had one
independent code review, whose findings are in section 11 and in the
changelog. The test suite is in `gno/` (`make test-gno`).
