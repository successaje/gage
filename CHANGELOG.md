# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). `v0.1.0` is the version deployed on mainnet.

## [Unreleased]

Changes on `main` after `v0.1.0`. The registry changes are **not deployed**:
a realm's code cannot be replaced at its path, so they wait for the next
registry version (see decision 14).

### Fixed

- **Registry: an author could keep a sponsor's GNOT locked.** `ExtendExpiry`
  measured its limit from the current block, so repeated extensions had no
  end. The limit is now `openedHeight + MaxDuration`, fixed when the claim
  opens.
- **Registry: a copied hash could block a challenger.** `Commit` refused a
  hash that anyone had already committed on the claim. A hash is bound to its
  challenger's address, so a copy is useless to the copier, yet it stopped the
  owner. Duplicates are now refused per challenger only.
- **Registry: `ListActivity` with a negative offset** failed instead of
  returning the newest events.
- **Registry pages: the author page showed 0 GNOT for Held claims.** It now
  shows what was returned.
- **Web: the claims list, claim page and profile scrolled sideways on
  phones.**

### Added

- **CLI: `--network local|onyx|mainnet`** (and `GAGE_NETWORK`) sets the RPC
  endpoint, chain id and registry together.
- The commands the CLI suggests next (`gage commit ...`, `gage reveal ...`)
  repeat the network they were run with.
- Tests for each fix above and for the network presets, and a hostile claim
  realm driven through a real stake, commits and reveals: a reveal that
  holds moves no coins, a check that reads the registry mid-reveal is
  harmless, and a panic with a non-string value pays the pot.
- README: screenshots of the hosted app, use cases, and the demo video.

## [0.1.0] - 2026-12-17

The version deployed on Gno.land mainnet (`gnoland-1`) and the Onyx testnet,
and the one submitted to the Gnome Tavern hackathon.


### Added

- **Claim interface** (`gno.land/p/gage/gage`): `NewClaim` with a panic guard,
  `Meta` with validation, the `PanicsPass` opt-out, `CommitHash`, and input
  decoders (`Ints`, `Int`, `Uint`, `Fields`, `FormatInts`).
- **Registry realm** (`gno.land/r/gage/gage`): `Register`, `Stake`, `TopUp`,
  `ExtendExpiry`, `Commit`, `Reveal`, `Settle`; JSON getters for claims,
  commits, profiles, leaderboards, activity, stats and parameters; a free
  `Try`; chain events for every action; gnoweb pages and an SVG badge.
  No owner, no fee, constant parameters.
- **Example claims**: sorted permutation (a sound merge sort and a
  deliberately buggy quicksort), ledger supply invariant, checked addition,
  and a key/value format round trip, each with the code it tests.
- **Tests**: registry unit and property-style tests for payouts and refunds,
  commit and reveal rules, expiry rules, Render output; a hostile claim realm.
- **CLI** (`gage`): `status`, `list`, `try`, `fuzz` with minimisation,
  `commit`, `reveal`, `receipts`, `stake`, `topup`, `extend`, `settle`, `new`.
- **Web app** (Next.js): landing, explore, claim page with a free try-it
  console and the commit and reveal flow, throw-down wizard (deploy, test,
  then stake), break tray and receipts, profile, Hall, activity, docs, badge
  page, settings, style guide, error pages, share images and a sitemap.
  Reads go straight to the chain over RPC; writes go through Adena or, on a
  local chain, the public gnodev test key. Dark and light themes.
- **Web tests**: unit tests for the protocol helpers, formatting, templates
  and design-token contrast; component tests; a Playwright journey on a local
  chain (browse, throw down, try, commit, reveal, payout, Held) and a check
  that every page renders cleanly in both themes at desktop and phone widths.
- **Brand kit** (`brand/`): mark, wordmark, lockups, favicons, app icon,
  custom icons, share-image template, palette and type notes.
- **Tooling**: Makefile, local seed script, testnet deploy script, CI
  workflow, issue and pull request templates.
- **Docs**: research notes, decision records, architecture, threat model,
  demo script, roadmap.

### Known limits of 0.1.0

- The two registry issues listed under Unreleased are present in the deployed
  realm. See `SECURITY.md`.
- The Adena adapter follows Adena's documentation but has not been run
  against the extension. Reads and the free try need no wallet; the full
  break has been run from the CLI and from the web app's local dev wallet.
