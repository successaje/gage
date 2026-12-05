# Roadmap

What comes after the first testnet deployment. Nothing here is done; dates
are intentions, not promises.

## Next: testnet release (v0.1.0)

- Deploy the registry, the interface package and the example claims to Onyx
  (`make deploy-testnet`), stake on the examples, and break the buggy
  quicksort claim on chain in the demo.
- Host the web app, point it at the deployment, tag `v0.1.0`.
- Run the Adena flows by hand on testnet (connect, stake, commit, reveal,
  deploy from the wizard) and fix whatever the documentation did not tell us.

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

## Mainnet

Gage moves GNOT between accounts, so it waits for GNOT transfers to be
enabled on mainnet (`gnoland-1`). Before deploying there:

- an independent review of `r/gage` and `p/gage`;
- a period on testnet with real stakes and at least one external break;
- a decision on the namespace the registry lives under.

## Later

- Claims that take structured inputs with a shared decoding library, so
  fuzzers can generate inputs from a schema.
- Claim templates for common properties (round trips, invariants, idempotence,
  comparison against a reference implementation).
- A review flow for claim reports that is visible on the claim page.

## Cadence

Monthly releases with a changelog entry and a short public update: what
shipped, what was broken on chain, what was held.
