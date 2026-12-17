package gage

import (
	"chain"
	"chain/banker"
	"chain/runtime"
	"errors"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"

	pg "gno.land/p/gage/gage"
)

var (
	alice = testutils.TestAddress("alice") // author
	bob   = testutils.TestAddress("bob")   // challenger
	carol = testutils.TestAddress("carol") // sponsor
	dave  = testutils.TestAddress("dave")  // second challenger
	salt  = "0123456789abcdef"
	gnot1 = int64(1_000_000)
	seq   = 0
)

func meta(title string) pg.Meta {
	return pg.Meta{Title: title, Property: "p", WhatBreaks: "w", Target: "gno.land/p/x/y", InputFormat: "text"}
}

// breaksOn returns a check that fails for exactly one input and panics for
// the input "panic".
func breaksOn(bad string) pg.CheckFn {
	return func(in string) error {
		if in == "panic" {
			var xs []int
			_ = xs[1]
		}
		if in == bad {
			return errors.New("counterexample")
		}
		return nil
	}
}

func bal(a address) int64 { return banker.NewReadonlyBanker().GetCoin(a, Denom) }

// testing.SetRealm applies to the frame that calls it, so tests set the
// caller inline: testing.SetRealm(user(x)).
func user(a address) runtime.Realm { return testing.NewUserRealm(a) }

// fund simulates the coins attached to a user call: the chain moves them
// to the realm before the function runs.
func fund(amount int64) {
	testing.SetOriginSend(chain.Coins{{Denom, amount}})
	testing.IssueCoins(selfAddr, chain.Coins{{Denom, amount}})
}

func register(cur realm, fn pg.CheckFn, opts ...pg.Option) uint64 {
	seq++
	path := "gno.land/r/test/claim" + i(int64(seq))
	testing.SetRealm(testing.NewCodeRealm(path))
	return Register(cross(cur), pg.NewClaim(fn, meta("Claim "+i(int64(seq))), opts...), alice)
}

// open registers a claim and stakes `amount` behind it for `dur` blocks.
func open(cur realm, fn pg.CheckFn, amount, dur int64) uint64 {
	id := register(cur, fn)
	testing.SetRealm(user(alice))
	fund(amount)
	Stake(cross(cur), id, height()+dur)
	return id
}

func height() int64 { return testing.GetContext().Height }

func commitAs(cur realm, who address, id uint64, input string) {
	testing.SetRealm(user(who))
	Commit(cross(cur), id, pg.CommitHash(input, salt, who, id))
}

func TestHappyPathHeld(cur realm, t *testing.T) {
	before := bal(selfAddr)
	id := open(cur, breaksOn("bad"), 5*gnot1, 100)
	rec := getClaim(id)
	uassert.Equal(t, "open", rec.state.String())
	uassert.Equal(t, 5*gnot1, rec.pot)
	uassert.Equal(t, before+5*gnot1, bal(selfAddr))

	// A challenger tries an input that does not break it.
	commitAs(cur, bob, id, "fine")
	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(bob))
	uassert.Equal(t, "holds", Reveal(cross(cur), id, "fine", salt))
	uassert.Equal(t, 1, rec.failedTries)
	uassert.Equal(t, 5*gnot1, rec.pot, "a failed reveal must not touch the pot")

	// Not settleable before expiry.
	testing.SetRealm(user(carol))
	uassert.AbortsWithMessage(t, cur, "gage: not settleable for another 98 blocks", func() { Settle(cross(cur), id) })

	testing.SkipHeights(400)
	aliceBefore := bal(alice)
	testing.SetRealm(user(carol)) // anyone can settle
	Settle(cross(cur), id)
	uassert.Equal(t, "held", rec.state.String())
	uassert.Equal(t, aliceBefore+5*gnot1, bal(alice))
	uassert.Equal(t, before, bal(selfAddr))
	uassert.Equal(t, int64(500), rec.standing, "5 GNOT x 100 blocks")
	uassert.Equal(t, int64(500), authors[alice].standing)

	testing.SetRealm(user(carol))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { Settle(cross(cur), id) })
}

func TestBreakPaysFullPot(cur realm, t *testing.T) {
	before := bal(selfAddr)
	id := open(cur, breaksOn("bad"), 3*gnot1, 1000)
	testing.SetRealm(user(carol))
	fund(2 * gnot1)
	TopUp(cross(cur), id)
	testing.SetRealm(user(dave))
	fund(7 * gnot1)
	TopUp(cross(cur), id)
	rec := getClaim(id)
	uassert.Equal(t, 12*gnot1, rec.pot)
	uassert.Equal(t, 3, len(rec.backers))

	commitAs(cur, bob, id, "bad")
	testing.SkipHeights(RevealDelay)
	bobBefore := bal(bob)
	paidBefore := totalPaidOut
	testing.SetRealm(user(bob))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt))

	uassert.Equal(t, bobBefore+12*gnot1, bal(bob), "challenger gets the whole pot")
	uassert.Equal(t, before, bal(selfAddr), "registry keeps nothing")
	uassert.Equal(t, "broken", rec.state.String())
	uassert.Equal(t, int64(0), rec.pot)
	uassert.Equal(t, 12*gnot1, rec.payout)
	uassert.Equal(t, "bad", rec.brokenInput)
	uassert.Equal(t, paidBefore+12*gnot1, totalPaidOut)
	uassert.Equal(t, 12*gnot1, breakers[bob].breaks[len(breakers[bob].breaks)-1].amount)

	// A broken claim is final.
	testing.SkipHeights(2000)
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { Settle(cross(cur), id) })
	testing.SetRealm(user(carol))
	fund(gnot1)
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open for top-ups", func() { TopUp(cross(cur), id) })
}

func TestCommitRevealRules(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)

	commitAs(cur, bob, id, "bad")
	// Too early.
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: too early, reveal opens in 2 blocks", func() { Reveal(cross(cur), id, "bad", salt) })
	testing.SkipHeights(1)
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: too early, reveal opens in 1 blocks", func() { Reveal(cross(cur), id, "bad", salt) })
	testing.SkipHeights(1)

	// Wrong salt, wrong input, short salt.
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: no commit of yours matches this input and salt", func() { Reveal(cross(cur), id, "bad", "fedcba9876543210") })
	uassert.AbortsWithMessage(t, cur, "gage: no commit of yours matches this input and salt", func() { Reveal(cross(cur), id, "other", salt) })
	uassert.AbortsWithMessage(t, cur, "gage: salt is too short", func() { Reveal(cross(cur), id, "bad", "short") })

	// Someone else cannot reveal Bob's commit, even knowing input and salt.
	testing.SetRealm(user(dave))
	uassert.AbortsWithMessage(t, cur, "gage: no commit of yours matches this input and salt", func() { Reveal(cross(cur), id, "bad", salt) })

	// Copying Bob's hash gains them nothing: it is bound to Bob's address,
	// so they cannot reveal it, and it does not get in Bob's way.
	bobHash := pg.CommitHash("bad", salt, bob, id)
	Commit(cross(cur), id, bobHash)
	uassert.AbortsWithMessage(t, cur, "gage: no commit of yours matches this input and salt", func() { Reveal(cross(cur), id, "bad", salt) })
	// Bob cannot commit the same hash twice.
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: this hash is already committed", func() { Commit(cross(cur), id, bobHash) })
	testing.SetRealm(user(dave))
	uassert.AbortsWithMessage(t, cur, "gage: hash must be 64 lowercase hex characters", func() { Commit(cross(cur), id, "xyz") })

	// After the window.
	testing.SkipHeights(RevealWindow + 1)
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: reveal window closed 1 blocks ago", func() { Reveal(cross(cur), id, "bad", salt) })
	uassert.Equal(t, "open", getClaim(id).state.String())

	// The last block of the window still works (a fresh salt: the old
	// hash stays recorded).
	const salt2 = "another-salt-0000"
	testing.SetRealm(user(bob))
	Commit(cross(cur), id, pg.CommitHash("bad", salt2, bob, id))
	testing.SkipHeights(RevealDelay + RevealWindow)
	testing.SetRealm(user(bob))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt2))
}

func TestFirstValidRevealWins(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 4*gnot1, 5000)
	commitAs(cur, bob, id, "bad")
	testing.SkipHeights(1)
	commitAs(cur, dave, id, "bad")
	testing.SkipHeights(RevealDelay)

	// Dave committed later but reveals first: he wins. See docs/decisions.md.
	daveBefore, bobBefore := bal(dave), bal(bob)
	testing.SetRealm(user(dave))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt))
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { Reveal(cross(cur), id, "bad", salt) })
	uassert.Equal(t, daveBefore+4*gnot1, bal(dave))
	uassert.Equal(t, bobBefore, bal(bob))
}

func TestRevealTwiceRejected(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)
	commitAs(cur, bob, id, "fine")
	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(bob))
	Reveal(cross(cur), id, "fine", salt)
	uassert.AbortsWithMessage(t, cur, "gage: this commit was already revealed", func() { Reveal(cross(cur), id, "fine", salt) })
}

func TestPanicCountsAsBreak(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 2*gnot1, 5000)
	uassert.True(t, strings.Contains(Try(id, "panic"), `"broken":true,"panicked":true`))
	commitAs(cur, bob, id, "panic")
	testing.SkipHeights(RevealDelay)
	before := bal(bob)
	testing.SetRealm(user(bob))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "panic", salt))
	uassert.Equal(t, before+2*gnot1, bal(bob))
	uassert.True(t, getClaim(id).brokenPanic)
}

func TestPanicsPassOptOut(cur realm, t *testing.T) {
	id := register(cur, breaksOn("bad"), pg.PanicsPass)
	testing.SetRealm(user(alice))
	fund(gnot1)
	Stake(cross(cur), id, height()+5000)
	commitAs(cur, bob, id, "panic")
	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(bob))
	uassert.Equal(t, "holds", Reveal(cross(cur), id, "panic", salt))
	uassert.True(t, strings.Contains(GetClaim(id), `"panicsPass":true`))
}

func TestSelfBreakAllowed(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)
	commitAs(cur, alice, id, "bad")
	testing.SkipHeights(RevealDelay)
	brokenBefore := authors[alice].broken
	standing := authors[alice].standing
	testing.SetRealm(user(alice))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt))
	uassert.Equal(t, brokenBefore+1, authors[alice].broken)
	uassert.Equal(t, standing, authors[alice].standing, "a broken claim earns no Standing")
}

func TestStakeRules(cur realm, t *testing.T) {
	id := register(cur, breaksOn("bad"))
	uassert.Equal(t, "pending", getClaim(id).state.String())
	h := height()

	// Pending claims cannot be committed against or topped up.
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { Commit(cross(cur), id, pg.CommitHash("x", salt, bob, id)) })
	testing.SetRealm(user(carol))
	fund(gnot1)
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open for top-ups", func() { TopUp(cross(cur), id) })

	// Only the named author opens it.
	testing.SetRealm(user(carol))
	fund(gnot1)
	uassert.AbortsWithMessage(t, cur, "gage: only the author named by the claim realm can open it", func() { Stake(cross(cur), id, h+100) })

	// Amount and denomination.
	testing.SetRealm(user(alice))
	fund(gnot1 - 1)
	uassert.AbortsWithMessage(t, cur, "gage: minimum is 1000000 ugnot", func() { Stake(cross(cur), id, h+100) })
	testing.SetRealm(user(alice))
	testing.SetOriginSend(chain.Coins{{"other", 5 * gnot1}})
	uassert.AbortsWithMessage(t, cur, "gage: send ugnot only", func() { Stake(cross(cur), id, h+100) })
	testing.SetOriginSend(chain.Coins{})
	uassert.AbortsWithMessage(t, cur, "gage: send ugnot only", func() { Stake(cross(cur), id, h+100) })

	// Expiry bounds.
	testing.SetRealm(user(alice))
	fund(gnot1)
	uassert.AbortsWithMessage(t, cur, "gage: expiry must be at least 30 blocks ahead", func() { Stake(cross(cur), id, h+MinDuration-1) })
	uassert.AbortsWithMessage(t, cur, "gage: expiry is too far ahead", func() { Stake(cross(cur), id, h+MaxDuration+1) })

	// A script or another realm cannot stake: the coins would not arrive.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/wrapper"))
	testing.SetOriginSend(chain.Coins{{Denom, gnot1}})
	uassert.AbortsWithMessage(t, cur, "gage: staking must be a direct call from a user account", func() { Stake(cross(cur), id, h+100) })

	testing.SetRealm(user(alice))
	fund(gnot1)
	Stake(cross(cur), id, h+MinDuration)
	testing.SetRealm(user(alice))
	fund(gnot1)
	uassert.AbortsWithMessage(t, cur, "gage: claim is already staked", func() { Stake(cross(cur), id, h+100) })
}

func TestRegisterRules(cur realm, t *testing.T) {
	c := pg.NewClaim(breaksOn("bad"), meta("x"))
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: Register must be called by a deployed claim realm", func() { Register(cross(cur), c, alice) })

	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/dup"))
	var zero pg.Claim
	uassert.AbortsWithMessage(t, cur, "gage: claim was not built with gage.NewClaim", func() { Register(cross(cur), zero, alice) })
	uassert.AbortsWithMessage(t, cur, "gage: invalid author address", func() { Register(cross(cur), c, address("nope")) })
	id := Register(cross(cur), c, alice)
	uassert.Equal(t, id, ClaimIDByPath("gno.land/r/test/dup"))
	uassert.AbortsWithMessage(t, cur, "gage: this realm already registered a claim", func() { Register(cross(cur), c, alice) })
}

func TestExtendExpiry(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 2*gnot1, 100)
	rec := getClaim(id)
	exp := rec.expiry

	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: only the author can extend the expiry", func() { ExtendExpiry(cross(cur), id, exp+10) })
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: expiry can only move later", func() { ExtendExpiry(cross(cur), id, exp) })
	uassert.AbortsWithMessage(t, cur, "gage: expiry can only move later", func() { ExtendExpiry(cross(cur), id, exp-1) })
	uassert.AbortsWithMessage(t, cur, "gage: expiry is too far ahead", func() { ExtendExpiry(cross(cur), id, height()+MaxDuration+1) })
	ExtendExpiry(cross(cur), id, exp+100)
	uassert.Equal(t, exp+100, rec.expiry)

	// Longer hold, more Standing: 2 GNOT x 200 blocks.
	testing.SkipHeights(250)
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { ExtendExpiry(cross(cur), id, exp+900) })
	Settle(cross(cur), id)
	uassert.Equal(t, int64(400), rec.standing)
}

func TestSettleWaitsForPendingCommit(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 40)
	testing.SkipHeights(39)
	commitAs(cur, bob, id, "bad") // last block before expiry
	testing.SkipHeights(1)
	testing.SetRealm(user(bob))
	uassert.AbortsWithMessage(t, cur, "gage: claim is not open", func() { Commit(cross(cur), id, pg.CommitHash("y", salt, bob, id)) })

	// The author cannot settle out from under a pending commit.
	testing.SkipHeights(5)
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: not settleable for another 297 blocks", func() { Settle(cross(cur), id) })
	testing.SetRealm(user(bob))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt))
}

func TestTooManyLiveCommits(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)
	for k := 0; k < MaxLiveCommits; k++ {
		commitAs(cur, bob, id, "in"+i(int64(k)))
	}
	testing.SetRealm(user(bob))
	h := pg.CommitHash("one more", salt, bob, id)
	uassert.AbortsWithMessage(t, cur, "gage: too many pending commits on this claim; reveal or let them expire", func() { Commit(cross(cur), id, h) })
	testing.SkipHeights(RevealDelay + RevealWindow + 1) // they expire
	testing.SetRealm(user(bob))
	Commit(cross(cur), id, h)
}

func TestReentrancyLock(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)
	const msg = "gage: re-entrant call while a claim is being checked"
	running = true
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, msg, func() { Settle(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, msg, func() { TopUp(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, msg, func() { Stake(cross(cur), id, 1) })
	uassert.AbortsWithMessage(t, cur, msg, func() { ExtendExpiry(cross(cur), id, 1) })
	uassert.AbortsWithMessage(t, cur, msg, func() { Commit(cross(cur), id, "") })
	uassert.AbortsWithMessage(t, cur, msg, func() { Reveal(cross(cur), id, "", "") })
	uassert.AbortsWithMessage(t, cur, msg, func() { Register(cross(cur), pg.Claim{}, alice) })
	running = false
}

// Property: for any mix of backers and amounts, Settle returns to each
// backer exactly what they put in, the registry's balance returns to where
// it started, and the global counters move by exactly the pot.
func TestRefundsConserveEveryUgnot(cur realm, t *testing.T) {
	rng := uint64(0x9E3779B97F4A7C15)
	next := func() uint64 {
		rng ^= rng << 13
		rng ^= rng >> 7
		rng ^= rng << 17
		return rng
	}
	for round := 0; round < 12; round++ {
		start := bal(selfAddr)
		lockedStart, returnedStart := totalLocked, totalReturned
		first := MinStake + int64(next()%7_000_003)
		id := open(cur, breaksOn("bad"), first, 60)
		put := map[address]int64{alice: first}
		order := []address{alice}
		n := int(next()%20) + 1
		for k := 0; k < n; k++ {
			who := testutils.TestAddress("b" + i(int64(next()%9)))
			amt := MinStake + int64(next()%999_999_937)
			testing.SetRealm(user(who))
			fund(amt)
			TopUp(cross(cur), id)
			if _, seen := put[who]; !seen {
				order = append(order, who)
			}
			put[who] += amt
		}
		var pot int64
		before := map[address]int64{}
		for _, a := range order {
			pot += put[a]
			before[a] = bal(a)
		}
		rec := getClaim(id)
		uassert.Equal(t, pot, rec.pot)
		uassert.Equal(t, start+pot, bal(selfAddr))
		uassert.Equal(t, lockedStart+pot, totalLocked)

		testing.SkipHeights(60)
		testing.SetRealm(user(carol))
		Settle(cross(cur), id)
		for _, a := range order {
			uassert.Equal(t, before[a]+put[a], bal(a), "exact refund")
		}
		uassert.Equal(t, start, bal(selfAddr), "no dust left behind")
		uassert.Equal(t, lockedStart, totalLocked)
		uassert.Equal(t, returnedStart+pot, totalReturned)
		uassert.Equal(t, int64(0), rec.pot)
	}
}

// Property: a break moves exactly the pot, whatever its composition.
func TestBreakConservesEveryUgnot(cur realm, t *testing.T) {
	amounts := []int64{1_000_000, 1_000_001, 999_999_999, 123_456_789_012, 1_000_003}
	for round, first := range amounts {
		start := bal(selfAddr)
		id := open(cur, breaksOn("bad"), first, 5000)
		pot := first
		for k := 0; k <= round; k++ {
			amt := amounts[(round+k)%len(amounts)] + int64(k)
			testing.SetRealm(user(testutils.TestAddress("s" + i(int64(k)))))
			fund(amt)
			TopUp(cross(cur), id)
			pot += amt
		}
		commitAs(cur, bob, id, "bad")
		testing.SkipHeights(RevealDelay)
		before := bal(bob)
		testing.SetRealm(user(bob))
		Reveal(cross(cur), id, "bad", salt)
		uassert.Equal(t, before+pot, bal(bob))
		uassert.Equal(t, start, bal(selfAddr))
	}
}

func TestStakeBlocksMaths(t *testing.T) {
	// Agrees with the direct formula wherever that does not overflow.
	cases := [][2]int64{{0, 10}, {1, 1}, {999_999, 1}, {1_000_000, 1}, {1_500_000, 3}, {7_123_456, 999}, {5_000_000, 100}, {123_456_789, 20_000_000}}
	for _, c := range cases {
		uassert.Equal(t, c[0]*c[1]/1_000_000, stakeBlocks(c[0], c[1]))
	}
	// The largest values the protocol allows do not overflow:
	// every GNOT that can exist (1e9 GNOT = 1e15 ugnot) for MaxDuration.
	big := stakeBlocks(1_000_000_000_000_000, MaxDuration)
	uassert.Equal(t, int64(20_000_000_000_000_000), big)
	// Monotonic in both arguments.
	uassert.True(t, stakeBlocks(2_000_001, 50) >= stakeBlocks(2_000_000, 50))
	uassert.True(t, stakeBlocks(2_000_000, 51) >= stakeBlocks(2_000_000, 50))
}

func TestStandingAccruesPerTopUp(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 2*gnot1, 100) // 2 GNOT from block 0
	testing.SkipHeights(40)
	testing.SetRealm(user(carol)) // 5 GNOT from block 40
	fund(3 * gnot1)
	TopUp(cross(cur), id)
	rec := getClaim(id)
	uassert.Equal(t, int64(2*40+5*60), rec.projected())
	testing.SkipHeights(500) // settling late earns nothing extra
	testing.SetRealm(user(alice))
	Settle(cross(cur), id)
	uassert.Equal(t, int64(380), rec.standing)
}

func TestGettersAreValidAndEscaped(cur realm, t *testing.T) {
	seq++
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/esc"))
	m := pg.Meta{Title: `Quote " and \ slash`, Property: "line1\nline2\ttab", WhatBreaks: "w", Target: "t"}
	id := Register(cross(cur), pg.NewClaim(breaksOn("bad"), m), alice)
	js := GetClaim(id)
	uassert.True(t, strings.Contains(js, `"title":"Quote \" and \\ slash"`), js)
	uassert.True(t, strings.Contains(js, `"property":"line1\nline2\ttab"`), js)
	uassert.True(t, strings.Contains(js, `"state":"pending"`))
	uassert.True(t, strings.HasPrefix(ListClaims("pending", 0, 5), `{"total":`))
	uassert.True(t, strings.Contains(Stats(), `"locked":`))
	// (The test harness resets bank balances between tests but keeps realm
	// state, so only the shape is checked here; the conservation tests
	// above check balances within one test.)
	uassert.True(t, strings.Contains(Solvency(), `"locked":`))
	uassert.True(t, strings.Contains(GetProfile(alice), `"standing":`))
	uassert.True(t, strings.HasPrefix(ListActivity(0, 3), `{"total":`))
	uassert.True(t, strings.HasPrefix(TopAuthors(5), `[{"address":`))
	uassert.Equal(t, pg.CommitHash("a", salt, bob, 3), CommitHash("a", salt, bob, 3))
}

func TestPendingCommitsIndex(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 5000)
	who := testutils.TestAddress("pending")
	uassert.Equal(t, `[]`, between(PendingCommits(who), `"items":`, "}"))
	commitAs(cur, who, id, "fine")
	uassert.True(t, strings.Contains(PendingCommits(who), `"status":"pending"`))
	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(who))
	Reveal(cross(cur), id, "fine", salt)
	uassert.Equal(t, `[]`, between(PendingCommits(who), `"items":`, "}"))
	uassert.True(t, strings.Contains(GetCommits(id, 0, 10), `"status":"held"`))
}

func between(s, a, b string) string {
	k := strings.Index(s, a)
	s = s[k+len(a):]
	return s[:strings.LastIndex(s, b)]
}

// An author cannot keep a sponsor's GNOT locked by extending again and
// again: the limit is counted from the block the claim opened.
func TestExtendCannotOutliveOpeningLimit(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), gnot1, 100)
	rec := getClaim(id)
	limit := rec.openedHeight + MaxDuration

	testing.SetRealm(user(carol))
	fund(50 * gnot1)
	TopUp(cross(cur), id)

	// Later on, the furthest the author can reach is still the same block.
	testing.SkipHeights(50)
	testing.SetRealm(user(alice))
	uassert.AbortsWithMessage(t, cur, "gage: expiry is too far ahead", func() { ExtendExpiry(cross(cur), id, height()+MaxDuration) })
	uassert.AbortsWithMessage(t, cur, "gage: expiry is too far ahead", func() { ExtendExpiry(cross(cur), id, limit+1) })
	ExtendExpiry(cross(cur), id, limit)
	uassert.Equal(t, limit, rec.expiry)
	uassert.AbortsWithMessage(t, cur, "gage: expiry can only move later", func() { ExtendExpiry(cross(cur), id, limit) })

	// At the limit the sponsor is repaid in full.
	testing.SkipHeights(MaxDuration)
	carolBefore := bal(carol)
	testing.SetRealm(user(carol))
	Settle(cross(cur), id)
	uassert.Equal(t, carolBefore+50*gnot1, bal(carol))
}

// Copying a pending commit's hash does not block its owner, and the copier
// cannot use it.
func TestCopiedHashDoesNotBlockTheOwner(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 3*gnot1, 5000)
	bobHash := pg.CommitHash("bad", salt, bob, id)

	// Dave sees Bob's transaction and gets the same hash in first.
	testing.SetRealm(user(dave))
	Commit(cross(cur), id, bobHash)
	testing.SetRealm(user(bob))
	Commit(cross(cur), id, bobHash)

	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(dave))
	uassert.AbortsWithMessage(t, cur, "gage: no commit of yours matches this input and salt", func() { Reveal(cross(cur), id, "bad", salt) })

	bobBefore := bal(bob)
	testing.SetRealm(user(bob))
	uassert.Equal(t, "broken", Reveal(cross(cur), id, "bad", salt))
	uassert.Equal(t, bobBefore+3*gnot1, bal(bob))
}

func TestActivityOffsets(cur realm, t *testing.T) {
	open(cur, breaksOn("bad"), gnot1, 100)
	uassert.Equal(t, ListActivity(0, 5), ListActivity(-1, 5))
	uassert.True(t, strings.Contains(ListActivity(1_000_000, 5), `"items":[]`), ListActivity(1_000_000, 5))
}

// The author page shows what a Held claim returned, not zero.
func TestAuthorPageShowsReturnedAmount(cur realm, t *testing.T) {
	id := open(cur, breaksOn("bad"), 7*gnot1, 40)
	testing.SkipHeights(60)
	testing.SetRealm(user(alice))
	Settle(cross(cur), id)
	row := claimRow(getClaim(id), height())
	uassert.True(t, strings.Contains(row, "| held | 7 |"), row)
}
