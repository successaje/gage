package quicksortclaim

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
	if r := try(""); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("3,1,2"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("garbage"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("2,2"); !strings.Contains(r, `"broken":true`) {
		t.Fatalf("should break: %s", r)
	}
	if r := try("1,3,3,2"); !strings.Contains(r, `"broken":true`) {
		t.Fatalf("should break: %s", r)
	}
}
