package evil

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gage/gage"
)

func broken(in string) bool { return strings.Contains(gage.Try(id, in), `"broken":true`) }

func TestHostileClaim(cur realm, t *testing.T) {
	author := testutils.TestAddress("author")
	got := RegisterNow(cur, author)
	if got == 0 || gage.ClaimIDByPath("gno.land/r/gage/tests/evil") != got {
		t.Fatal("did not register under this realm's path")
	}

	// Every kind of panic inside the claim realm is a break, not an abort.
	for _, in := range []string{"bad", "nilpanic", "structpanic", "deep"} {
		if !broken(in) {
			t.Fatalf("%q should break", in)
		}
	}
	// Read-only calls back into the registry are harmless.
	if broken("recurse") || broken("fine") {
		t.Fatal("should hold")
	}

	// Swapping the realm's own copy changes nothing in the registry.
	Swap(cur)
	if !broken("bad") {
		t.Fatal("the registry must keep the function it was registered with")
	}

	// State the check reads is the author's to change, and it shows: this
	// is why the claim's source is the first thing every UI displays.
	if broken("armed") {
		t.Fatal("not armed yet")
	}
	Arm(cur)
	if !broken("armed") {
		t.Fatal("armed")
	}
}
