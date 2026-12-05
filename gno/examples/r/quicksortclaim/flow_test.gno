package quicksortclaim

import (
	"chain"
	"chain/banker"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"

	pg "gno.land/p/gage/gage"
	"gno.land/r/gage/gage"
)

// The whole loop through the real registry and a real claim realm:
// stake, commit, wait, reveal, get paid.
func TestBreakTheBuggySort(cur realm, t *testing.T) {
	const stake = int64(25_000_000)
	const salt = "flow-test-salt-0001"
	reg := chain.PackageAddress("gno.land/r/gage/gage")
	bob := testutils.TestAddress("bob")
	bank := banker.NewReadonlyBanker()
	id := ClaimID()

	testing.SetRealm(testing.NewUserRealm(Author))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	testing.IssueCoins(reg, chain.Coins{{"ugnot", stake}})
	gage.Stake(cross(cur), id, testing.GetContext().Height+1000)

	testing.SetRealm(testing.NewUserRealm(bob))
	testing.SetOriginSend(chain.Coins{})
	gage.Commit(cross(cur), id, pg.CommitHash("2,2", salt, bob, id))
	testing.SkipHeights(gage.RevealDelay)

	before := bank.GetCoin(bob, "ugnot")
	testing.SetRealm(testing.NewUserRealm(bob))
	if got := gage.Reveal(cross(cur), id, "2,2", salt); got != "broken" {
		t.Fatalf("reveal: %s", got)
	}
	if got := bank.GetCoin(bob, "ugnot") - before; got != stake {
		t.Fatalf("paid %d, want %d", got, stake)
	}
	if bank.GetCoin(reg, "ugnot") != 0 {
		t.Fatal("registry should hold nothing")
	}
	js := gage.GetClaim(id)
	for _, want := range []string{`"state":"broken"`, `"brokenInput":"2,2"`, `"payout":25000000`, `"brokenReason":"output has a different length than the input"`} {
		if !strings.Contains(js, want) {
			t.Fatalf("missing %s in %s", want, js)
		}
	}
}
