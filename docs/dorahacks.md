# DoraHacks build: text to paste

Fields for the Gnome Tavern submission form. Lines in [brackets] are filled
in when the thing exists.

## Name

Gage

## One-liner

Stake on your code. The chain pays whoever breaks it.

## Short description

Gage lets a Gno developer back a claim about their code with GNOT. Anyone who finds an input that breaks the claim is paid the whole pot by the chain, in the same transaction: no judge, no committee, no appeal. Claims that reach their expiry unbroken build the author's public Standing.

## Links

- Repository: https://github.com/successaje/gage
- Testnet deployment (Onyx): https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage
- Testnet realm path: `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage`
- Demo video: https://raw.githubusercontent.com/successaje/gage/6af01cd183efbee4f38e6d0910af40f94568b543/docs/assets/gage-demo.mp4
- Mainnet deployment link: https://gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage
- Mainnet realm or package path: `gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage`
- DoraHacks build: https://dorahacks.io/build/54753 (submitted to Gnome Tavern; the two mainnet lines were added to Details on 2026-12-17)

## Full description (Markdown)

```markdown
## The problem

"This code is tested" is a sentence anyone can write. It costs nothing to say, nothing if it turns out to be wrong, and the person who finds the bug is usually paid late, after an argument, or not at all.

## What Gage does

A claim is a small Gno function that checks one property, such as "this sort always returns a sorted permutation" or "transfers never change total supply". The author deploys it as a realm and locks GNOT behind it until a block height they choose.

1. **Throw down.** Write a claim, deploy it, stake GNOT. Anyone can add to the pot.
2. **Try it.** The claim's source is on chain, and running it on an input is a free query.
3. **Break it.** Commit a hash of the breaking input, wait two blocks, reveal. The registry runs the claim on the input and, if it fails, pays the whole pot in that transaction. The wait stops anyone copying an input out of a pending transaction.
4. **Stand.** If nobody breaks it before expiry, every backer gets their stake back in full and the author earns Standing: GNOT at stake multiplied by the blocks it stayed at stake.

In medieval law a gage was the glove a knight threw down as a pledge and a challenge. Gage is that for code.

## Try it on Onyx

- Registry: https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage
- Five example claims are deployed and staked, including a deliberately buggy quicksort. Try the input `2,2` against it.
- Demo video: [link]

## Why it needs Gno

- **Claims are plain Go.** Any Go engineer can read what is being promised in a minute.
- **The source is on chain.** The exact text the author is betting on can be read from any node. Nobody has to trust a separately published copy.
- **A claim imports the code it tests.** The chain links the two at a fixed path, so anyone can write a claim about any published package.
- **No frontend required.** The registry renders its own pages in gnoweb.

## What's in the repo

- **Registry realm** with no owner, no admin function, no upgrade path and no fee.
- **Claim interface package** with a panic guard, so a claim that panics counts as broken.
- **Five example claims** and the packages they test.
- **`gage` CLI** to scaffold, try, fuzz, commit and reveal. `gage fuzz` finds and minimises a counterexample locally.
- **Web app** that reads the chain directly, with no backend and no indexer. Every number shown comes from the chain.
- Tests for all of it, run in CI, including an end-to-end break against a real chain.

Gage is an independent project, not affiliated with Gno.land. It has not been audited.
```
