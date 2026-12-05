# Architecture

## Pieces

```
gage/
├─ gno/                     on-chain code (a gnodev workspace)
│  ├─ p/gage/               gno.land/p/gage/gage   claim interface: NewClaim, Meta, CommitHash, decoders
│  ├─ r/gage/               gno.land/r/gage/gage   registry realm: stakes, commit and reveal, payouts, getters, Render
│  ├─ examples/p/*          example code under test (sorts, quicksort, ledger, safemath, kv)
│  ├─ examples/r/*claim     example claim realms, one per package above
│  └─ tests/evil            a hostile claim realm, used only by tests
├─ cli/gage/                the `gage` command (Go)
├─ web/                     the web app (Next.js)
├─ scripts/                 seed and deploy helpers
└─ docs/
```

## Who talks to whom

```mermaid
flowchart LR
  subgraph chain[Gno chain]
    P[p/gage<br/>claim interface]
    R[r/gage<br/>registry realm]
    C[claim realm<br/>written by an author]
    T[code under test]
    C -- imports --> P
    C -- imports --> T
    C -- "Register(claim, author) in init" --> R
    R -- "runs the guarded check" --> C
  end
  W[Web app] -- "vm/qeval, vm/qrender, vm/qfile (read)" --> chain
  W -- "transactions via Adena" --> R
  CLI[gage CLI] -- "read queries" --> chain
  CLI -- "signed transactions" --> R
  G[gnoweb] -- "Render(path)" --> R
```

There is no backend. Reads are plain RPC queries against any node. Writes are
transactions signed by the user's wallet (web) or key (CLI).

## Life of a claim

```mermaid
stateDiagram-v2
  [*] --> Pending: claim realm deployed, Register
  Pending --> Open: author calls Stake
  Open --> Open: TopUp, ExtendExpiry, Commit, Reveal that holds
  Open --> Broken: Reveal that fails the claim (pot paid to the challenger)
  Open --> Held: Settle after expiry (stakes returned)
  Broken --> [*]
  Held --> [*]
```

`Expiring` is not a stored state. Getters report an Open claim as "expiring"
when it is within `ExpiringWindow` blocks of its expiry.

## The break, step by step

```mermaid
sequenceDiagram
  participant Ch as Challenger
  participant R as Registry realm
  participant C as Claim realm
  Ch->>R: Try(id, input)  (free query)
  R->>C: guarded check
  C-->>R: broken / holds
  Ch->>R: Commit(id, hash(input, salt, challenger, id))
  Note over Ch,R: wait RevealDelay blocks
  Ch->>R: Reveal(id, input, salt)
  R->>R: recompute hash, find the caller's commit, check the window
  R->>C: guarded check
  C-->>R: broken
  R->>Ch: whole pot, in this transaction
```

## Data model (registry)

All state is unexported package variables in `gno/r/gage/state.gno`.

- `claims []*claimRec`: one record per claim; the id is the index plus one.
  A record holds the registry's copy of the `Claim`, its metadata, state, pot,
  expiry, backers, commits, Standing accrual and the break or settlement
  outcome.
- `byPath`: claim realm path to id (one claim per realm).
- `authors`, `breakers`, `backings`, `pendings`: per-address indexes for
  profiles, leaderboards and the break tray.
- `feed`: the activity log.
- Counters: `totalLocked`, `totalPaidOut`, `totalReturned`, `nOpen`,
  `nBroken`, `nHeld`.
- `running`: a re-entrancy flag set while a check executes in `Reveal`.

## Reads

Every getter returns a JSON string (`getters.gno`): `GetClaim`, `ListClaims`,
`GetCommits`, `PendingCommits`, `GetProfile`, `TopAuthors`, `TopBreakers`,
`ListActivity`, `ClaimActivity`, `Stats`, `Params`, `Solvency`, plus `Try` and
`CommitHash`. `Render` serves gnoweb pages and the SVG badge.

## Web app

- `web/lib/gno/rpc.ts`: JSON-RPC client for `abci_query` and `status`, and the
  parser for `vm/qeval` output.
- `web/lib/gno/registry.ts`: typed wrappers over the getters.
- `web/lib/gno/commit.ts`: the commit hash (same test vector as the Gno
  package and the CLI).
- `web/lib/gno/receipts.ts`: break receipts in `localStorage`, with import
  and export in the CLI's file format.
- `web/lib/gno/wallet.ts`: the Adena adapter and the local development wallet.

## CLI

One Go package, `cli/gage`, built on `gnoclient`. `gage fuzz` downloads a
claim realm and its dependencies with `vm/qfile` into a local workspace,
generates a test harness that runs inputs through the same guarded check the
registry uses, and runs it with `gno test`. See [cli/README.md](../cli/README.md).

## Local development

`make dev` starts gnodev on the `gno/` workspace with one block per second,
stakes on the example claims (`scripts/seed.sh`) and starts the web app
pointed at the local chain. gnoweb is on <http://127.0.0.1:8888/r/gage/gage>.
