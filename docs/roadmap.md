# Roadmap

What comes after `v0.1.0`. Nothing under "Next" or later is done; dates are
intentions, not promises.

## Done: v0.1.0 (2026-12-17)

- Registry, interface package and example claims deployed on the Onyx testnet
  and on Gno.land mainnet, with stakes on the examples.
- Web app hosted at <https://gage-web.vercel.app>, reading mainnet.
- One independent code review of `r/gage` and `p/gage`.

## Next: registry v2

The review found two design flaws and one scaling limit. The first two are
fixed on `main`; all three ship together as a new registry at a new path,
because a realm's code cannot be replaced.

- **Extension limit counted from the opening block** (fixed on `main`).
- **Duplicate commits refused per challenger only** (fixed on `main`).
- **Bounded storage.** Move claims, commits and the per-address indexes into
  `avl.Tree`, and drop the on-chain activity log in favour of the events the
  registry already emits, so the cost of a transaction stops growing with
  history.
- **Index a claim under its author when it is staked**, not when it
  registers, so nobody can attach unstaked claims to someone else's profile.
- **Hostile-realm tests on the money path**: a panic break, an attempted
  callback and a state flip, each through a real stake, commit and reveal.
- **Run the Adena flows by hand** (connect, stake, commit, reveal, deploy
  from the wizard) and fix whatever the documentation did not tell us.
- **A first external break.** The buggy quicksort example on mainnet has
  8 GNOT behind it for whoever takes it.

## Soon after

- **Claims on real packages.** Write claims for a few widely imported pure
  packages in the Gno examples tree (data structures, formatting, token
  ledgers) and invite their authors to adopt or correct them.
- **Sponsored claims.** Make it easy for a project to top up a claim on code
  it depends on, and show sponsors on the claim and the badge.
- **Badges in the wild.** A short guide for package authors, and a
  `gage badge` command that prints the snippet.
- **Gas signal.** Record the gas of every reveal in the activity log so the
  claim page can show measured cost from real attempts instead of a dry run.
- **Indexer (optional).** A small service on `gnolang/tx-indexer` for the
  activity feed and leaderboards once history outgrows in-realm lists. The
  site keeps working without it.

## Later

- Claims that take structured inputs with a shared decoding library, so
  fuzzers can generate inputs from a schema.
- Claim templates for common properties (round trips, invariants, idempotence,
  comparison against a reference implementation).
- A review flow for claim reports that is visible on the claim page.

## Cadence

Monthly releases with a changelog entry and a short public update: what
shipped, what was broken on chain, what was held.
