# Contributing

Thanks for looking. Gage is small enough to read in an afternoon:
[docs/architecture.md](docs/architecture.md) is the map and
[docs/decisions.md](docs/decisions.md) explains why things are the way they
are.

## Setup

You need Go 1.25+, Node 24+, and the Gno tools (`gno`, `gnokey`, `gnodev`) at
v1.8.0. See the [Gno install guide](https://docs.gno.land).

```bash
git clone https://github.com/successaje/gage && cd gage
(cd web && npm install)
make dev        # local chain + example claims + web app on http://localhost:3000
```

`make help` lists every target. The ones you will use most:

| Target | What it does |
|---|---|
| `make dev` | gnodev, seeded example claims, web app |
| `make test` | Gno tests, CLI tests, web unit tests and type check |
| `make lint` | `gno lint`, `gofmt`, `go vet`, ESLint, Prettier |
| `make fmt` | format everything |
| `make e2e` | Playwright against a running local chain |

## Ground rules

- **Changes to `gno/r/gage` or `gno/p/gage` need tests.** These packages hold
  money. If a change touches payouts, refunds or commit and reveal, add a test
  that checks balances before and after. If it changes the threat model or
  reverses a decision, update `SECURITY.md` or `docs/decisions.md` in the same
  pull request.
- **No admin keys.** The registry has no owner and no changeable parameters.
  Proposals that add one need a very good reason.
- **Honest interfaces.** Every number shown comes from the chain. No sample
  data, no invented activity. If a number is zero, show a zero state.
- **Explain money.** Any screen or command that leads to a signature says
  what is sent, where, what can happen to it, and whether it can be undone.

## Commits and pull requests

- [Conventional Commits](https://www.conventionalcommits.org):
  `feat(registry): ...`, `fix(web): ...`, `docs: ...`, `test: ...`,
  `chore: ...`, `ci: ...`. Say why in the body when it is not obvious.
- One working unit per commit. Each commit should leave the build green.
- Attribution reflects who did the work. Commits written or substantially
  written by an AI assistant carry a `Co-Authored-By:` trailer naming it.
  Commits written by a person do not.
- Larger features go through a pull request with a description and, for UI
  work, screenshots. Fill in the template.

## Reporting problems

- Bugs and ideas: the issue templates.
- A misleading claim on a deployed registry: the "Claim report" template.
- Anything that puts funds at risk: privately, see [SECURITY.md](SECURITY.md).

## Licence

By contributing you agree that your contribution is licensed under the
[Apache License 2.0](LICENSE).
