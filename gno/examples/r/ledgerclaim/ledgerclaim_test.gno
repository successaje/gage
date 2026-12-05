package ledgerclaim

import (
	"strings"
	"testing"

	"gno.land/r/gage/gage"
)

func try(in string) string { return gage.Try(ClaimID(), in) }

func TestClaim(t *testing.T) {
	if ClaimID() == 0 {
		t.Fatal("claim did not register")
	}
	if r := try("m a 10;t a b 4"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("m a 10;t a b 40;t b a 1"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("m a 1000000000000000;m b 1000000000000000;t a b 5"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("m a -5;t a a 3;m a 3;t a a 3"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("nonsense"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("m a 9223372036854775807;m a 9223372036854775807"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
}
