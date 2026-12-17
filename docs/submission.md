# Hackathon submission checklist

Status as of the last update to this file. Boxes are ticked only for things
that exist and were verified.

## Required

- [x] **Live mainnet deployment.** Deployed to `gnoland-1` on 2026-12-17
      (blocks 2352574 to 2352594) with `scripts/deploy-mainnet.sh`, from the
      key that deployed on Onyx, and enabled by a package approver the same
      day. Registry: `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage`
      ([gnoweb](https://gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage)).
      Four example claims are open with 22 GNOT at stake (quicksort 8, sort 6,
      ledger 4, safemath 4) until about block 3,055,600. The kv example was
      still waiting for an approver when this was written. See decision 13.
- [x] **Live testnet deployment.** Deployed to Onyx (`onyx-1`) on 2026-12-10
      with `make deploy-testnet`, under the deployer's address as namespace.
  - Registry: `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage`
    ([gnoweb](https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage))
  - Interface package: `gno.land/p/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage`
  - Example claims: five, under `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/examples/`, all registered
  - A claim broken on chain by the demo: _not yet_
- [x] **Public repository.** https://github.com/successaje/gage (Apache-2.0).
- [x] **Genuine Gno component.** The registry realm, the claim interface
      package and five example claims are written in Gno and pass
      `gno test ./...` on Gno v1.8.0. The full break (stake, commit, reveal,
      payout in the same transaction) was run with signed transactions on a
      local gnodev chain.
- [x] **README.**
- [x] **Hosted web app.** https://gage-web.vercel.app, deployed to Vercel on
      2026-12-17 with mainnet as the default network.
- [x] **Demo video.** [YouTube](https://youtu.be/uPHxqXYsAGY) and
      [assets/gage-demo.mp4](assets/gage-demo.mp4), recorded with
      `npm run demo`: the Onyx deployment (read-only tour and a free try),
      then a full break on a local chain. The footage is recorded with
      `DEMO_CAPTIONS=0`, then cut to a voiceover
      ([demo-voiceover.txt](demo-voiceover.txt)) with title cards and music.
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
- [x] Web unit and component tests (90), and the Playwright journey on a local
      gnodev chain: browse without a wallet, throw down a claim on the buggy
      sort, try an input, commit and reveal as a second account, see the
      payout, and see a second claim Held after its expiry.
- [x] Every page renders without console errors or sideways scroll in dark
      and light, at 1280px and 375px (automated), plus a visual pass.
- [x] Lighthouse on a production build against the local chain: landing and
      claim page both 100 for performance, accessibility, best practices and
      SEO.

## Verified on GitHub

- [x] The CI workflow: Gno packages, CLI (gofmt, vet, tests, golangci-lint),
      web app (lint, typecheck, tests, build) and the Playwright journey
      against gnodev all pass on `main`.

## Not verified

- [ ] The Adena adapter against the real extension.
