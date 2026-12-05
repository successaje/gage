package kvclaim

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
	if r := try("a\t1"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("a=b\t;;\\\\"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("\t"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("k\tv\nk\tv"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("no tab"); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
	if r := try("a\\\\\t=\n;\t\\\\="); !strings.Contains(r, `"broken":false`) {
		t.Fatalf("should hold: %s", r)
	}
}
