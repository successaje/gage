package evil

import (
	"chain"
	"chain/banker"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"

	pg "gno.land/p/gage/gage"
	"gno.land/r/gage/gage"
)

// The hostile claim on the money path: a real stake, real commits and real
// reveals through the registry, from a separate claim realm.
func TestHostileClaimWithMoneyAtStake(cur realm, t *testing.T) {
	const stake = int64(5_000_000)
	const salt = "evil-flow-salt-0001"
	reg := chain.PackageAddress("gno.land/r/gage/gage")
	author := testutils.TestAddress("author")
	bob := testutils.TestAddress("bob")
	dave := testutils.TestAddress("dave")
	bank := banker.NewReadonlyBanker()

	if id == 0 {
		RegisterNow(cur, author)
	}
	regBefore := bank.GetCoin(reg, "ugnot")

	testing.SetRealm(testing.NewUserRealm(author))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	testing.IssueCoins(reg, chain.Coins{{"ugnot", stake}})
	gage.Stake(cross(cur), id, testing.GetContext().Height+1000)
	testing.SetOriginSend(chain.Coins{})

	// Dave commits to an input that fails only once the author's state has
	// flipped; Bob commits to one that makes the claim panic; a third commit
	// makes the check call back into the registry's read-only functions.
	testing.SetRealm(testing.NewUserRealm(dave))
	gage.Commit(cross(cur), id, pg.CommitHash("unarmed-input", salt, dave, id))
	gage.Commit(cross(cur), id, pg.CommitHash("recurse", salt, dave, id))
	testing.SetRealm(testing.NewUserRealm(bob))
	gage.Commit(cross(cur), id, pg.CommitHash("structpanic", salt, bob, id))
	testing.SkipHeights(gage.RevealDelay)

	// Swapping the realm's own copy of the claim after staking changes
	// nothing: the registry runs the function it was registered with.
	Swap(cur)

	// A reveal that holds costs the challenger nothing but gas and leaves
	// the pot where it was.
	daveBefore := bank.GetCoin(dave, "ugnot")
	testing.SetRealm(testing.NewUserRealm(dave))
	if got := gage.Reveal(cross(cur), id, "unarmed-input", salt); got != "holds" {
		t.Fatalf("reveal of a passing input: %s", got)
	}
	// A check that reads the registry during a reveal does no harm either.
	testing.SetRealm(testing.NewUserRealm(dave))
	if got := gage.Reveal(cross(cur), id, "recurse", salt); got != "holds" {
		t.Fatalf("reveal of the read-back input: %s", got)
	}
	if bank.GetCoin(dave, "ugnot") != daveBefore || bank.GetCoin(reg, "ugnot") != regBefore+stake {
		t.Fatal("a failed reveal moved coins")
	}

	// A panic with a non-string value inside the claim realm is a break,
	// and the pot is paid in the same call.
	bobBefore := bank.GetCoin(bob, "ugnot")
	testing.SetRealm(testing.NewUserRealm(bob))
	if got := gage.Reveal(cross(cur), id, "structpanic", salt); got != "broken" {
		t.Fatalf("reveal of a panicking input: %s", got)
	}
	if got := bank.GetCoin(bob, "ugnot") - bobBefore; got != stake {
		t.Fatalf("paid %d, want %d", got, stake)
	}
	if bank.GetCoin(reg, "ugnot") != regBefore {
		t.Fatal("the registry kept part of the pot")
	}
	js := gage.GetClaim(id)
	for _, want := range []string{`"state":"broken"`, `"failedTries":2`, `"payout":5000000`} {
		if !strings.Contains(js, want) {
			t.Fatalf("missing %s in %s", want, js)
		}
	}

	// Nothing more can be taken from a broken claim.
	testing.SetRealm(testing.NewUserRealm(dave))
	r := revive(func() { gage.Commit(cross(cur), id, pg.CommitHash("bad", salt, dave, id)) })
	if r == nil {
		t.Fatal("commit on a broken claim was accepted")
	}
}
