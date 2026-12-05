# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). `v0.1.0` will be tagged at the
first testnet deployment.

## [Unreleased]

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

### Not done yet

- No deployment on a public network.
- The Adena adapter follows Adena's documentation but has not been run
  against the extension.
- No demo video or GIF has been recorded.
- The CI workflow has not run on GitHub yet.
