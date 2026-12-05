# Demo video script

Target length: 2 to 3 minutes. Record against the Onyx testnet once Gage is
deployed there (until then it can be rehearsed on a local chain with
`make dev`). Everything shown must be real: real transactions, real numbers
from the chain.

Screen: browser at 1440×900, dark theme. Terminal ready for one CLI shot.

## 0:00 — The problem (15 s)

*Screen: a package README with a "tested" badge.*

> "Every package says it's safe. A README badge costs nothing, so it tells
> you nothing. What if saying 'this code is correct' cost money when you're
> wrong?"

## 0:15 — What Gage is (15 s)

*Screen: Gage landing page. Hover the live strip so the numbers are legible.*

> "Gage lets a Gno developer put GNOT behind a claim about their code. Anyone
> who finds an input that breaks the claim is paid by the chain. No judge, no
> committee. These numbers are read from the registry realm."

## 0:30 — Throw down (30 s)

*Screen: /new. Pick the sort template, target the buggy quicksort example,
show the generated claim source, fill "What would break this?", choose a
stake and an expiry. Two signatures: deploy, then stake.*

> "A claim is a small Gno function. This one says: quicksort returns a sorted
> permutation of its input. I deploy it, and I stake GNOT behind it. The
> stake is locked until the expiry. I can't pull it out early."

*The claim card gets its seal.*

## 1:00 — Try it for free (20 s)

*Screen: the claim page. Source tab first, then the Try it console.*

> "The claim's source is on chain, so you read exactly what I'm betting on.
> Testing an input is a read-only query. It's free."

*Type `3,1,2` → holds. Type `2,2` → breaks, with the reason.*

> "Three, one, two holds. Two, two doesn't. The sort drops a duplicate."

*Optional terminal cut (5 s): `gage fuzz <id>` finding and minimising a
counterexample.*

## 1:20 — Commit (15 s)

*Screen: Break it. Enter `2,2`, read the money explanation, sign the commit.
Show the receipt download and the countdown ring.*

> "If I just sent that input, anyone watching could copy it. So first I
> commit to its hash. The salt is saved on my machine before anything is
> sent."

## 1:35 — Reveal and payout (25 s)

*Screen: the countdown reaches zero, the Reveal button pulses once. Click,
sign.*

> "Two blocks later I reveal. The registry runs the claim on my input, on
> chain."

*The crack draws across the card, the pill flips to Broken, the payout rolls
into the balance. Hold for two seconds.*

> "It fails, and the whole pot is mine. Same transaction."

*Click through to the transaction or the registry page on gnoweb to show the
`GageBreak` event and the coin transfer.*

## 2:00 — Held and Standing (20 s)

*Screen: a Held claim (the sound sort or safemath example), then the author's
profile.*

> "When nobody breaks a claim before it expires, the stake goes back and the
> claim is recorded as Held. Held claims add up to the author's Standing:
> GNOT at stake, times blocks it stayed at stake."

## 2:20 — The badge (15 s)

*Screen: the badge page, copy the Markdown snippet, then a package README on
GitHub showing the live badge.*

> "And this is the badge for the README. It isn't a claim that the code was
> tested. It says how much money is waiting for whoever proves it wrong, and
> for how long nobody has."

## 2:35 — Close (10 s)

*Screen: landing page hero.*

> "Gage. Stake on your code. The chain pays whoever breaks it."

## Checklist before recording

- [ ] Registry and example claims deployed; `NEXT_PUBLIC_REGISTRY_ONYX` set.
- [ ] Two funded testnet accounts: an author and a challenger.
- [ ] A claim that is already Held (stake one with a short expiry the day
      before and settle it).
- [ ] A real package README with the badge embedded.
- [ ] Reduced motion off; notifications off; wallet unlocked.
