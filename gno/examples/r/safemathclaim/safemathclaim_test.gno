package safemathclaim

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
	if r := try("1,2"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("9223372036854775807,1"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("-9223372036854775808,-1"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("9223372036854775807,-9223372036854775808"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("-9223372036854775808,9223372036854775807"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("0,0"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("x"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("-1,-9223372036854775807"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
}
