# Hackathon submission checklist

Status as of the last update to this file. Boxes are ticked only for things
that exist and were verified.

## Required

- [ ] **Live testnet deployment.** Not deployed yet. Needs a funded Onyx key
      (`make deploy-testnet KEY=...`).
  - Registry: _not deployed yet_
  - Interface package: _not deployed yet_
  - Example claims: _not deployed yet_
  - A claim broken on chain by the demo: _not yet_
- [ ] **Public repository.** The code is in a local git repository; it has not
      been pushed.
- [x] **Genuine Gno component.** The registry realm, the claim interface
      package and five example claims are written in Gno and pass
      `gno test ./...` on Gno v1.8.0. The full break (stake, commit, reveal,
      payout in the same transaction) was run with signed transactions on a
      local gnodev chain.
- [x] **README.**
- [ ] **Demo video.** Script in [demo-script.md](demo-script.md); not recorded.
- [x] **Short description.** See below.

## Short description

> Gage lets a Gno developer back a claim about their code with GNOT. Anyone
> who finds an input that breaks the claim is paid automatically by the
> chain: no judge, no committee, no appeal. Claims are plain Gno, their
> source is stored on chain, and unbroken claims build the author's public
> Standing.

## Branding

- [x] The name, logo and site do not use Gno.land's marks.
- [x] The footer and the README say "Not affiliated with Gno.land".
- [x] Example claims deployed by the maintainers are titled "Example: ...".

## Verified locally

- [x] `gno test ./...` in `gno/` (registry, interface, examples, hostile claim).
- [x] CLI unit tests, and the CLI integration test against a private gnodev.
- [x] `scripts/seed.sh` and `scripts/settle-demo.sh` against a private gnodev.
- [x] The namespace rewrite in `scripts/deploy-testnet.sh`: the rewritten
      packages lint cleanly and the example claims pass their tests through
      the rewritten registry.

## Not verified

- [ ] `scripts/deploy-testnet.sh` end to end against Onyx (no key).
- [ ] The Adena adapter against the real extension.
- [ ] The CI workflow on GitHub (the repository has not been pushed).
