package gage

import (
	"errors"
	"testing"
)

var okMeta = Meta{Title: "t", Property: "p", WhatBreaks: "w", Target: "gno.land/p/x/y"}

func TestGuardResults(t *testing.T) {
	c := NewClaim(func(in string) error {
		switch in {
		case "bad":
			return errors.New("violated")
		case "panic":
			var xs []int
			_ = xs[3]
		case "custom":
			panic("boom")
		}
		return nil
	}, okMeta)

	if r := c.Check("fine"); r.Broken || r.Panicked {
		t.Fatalf("fine: %v", r.Reason)
	}
	if r := c.Check("bad"); !r.Broken || r.Panicked || r.Reason != "violated" {
		t.Fatalf("bad: broken=%v reason=%q", r.Broken, r.Reason)
	}
	if r := c.Check("panic"); !r.Broken || !r.Panicked {
		t.Fatalf("runtime panic must break: %q", r.Reason)
	}
	if r := c.Check("custom"); !r.Broken || r.Reason != "panic: boom" {
		t.Fatalf("custom panic: %q", r.Reason)
	}
}

func TestPanicsPassOptOut(t *testing.T) {
	c := NewClaim(func(in string) error { panic("x") }, okMeta, PanicsPass)
	r := c.Check("anything")
	if r.Broken || !r.Panicked {
		t.Fatalf("opt-out: broken=%v panicked=%v", r.Broken, r.Panicked)
	}
	if !c.PanicsPass() {
		t.Fatal("flag not recorded")
	}
}

func TestZeroClaimIsInvalid(t *testing.T) {
	var c Claim
	if c.Valid() {
		t.Fatal("zero claim must be invalid")
	}
	if c.Check("x").Broken {
		t.Fatal("zero claim must never report a break")
	}
}

func TestOversizeInputNeverBreaks(t *testing.T) {
	c := NewClaim(func(in string) error { return errors.New("always") }, okMeta)
	big := make([]byte, MaxInput+1)
	if c.Check(string(big)).Broken {
		t.Fatal("oversize input must not break")
	}
}

func TestMetaValidate(t *testing.T) {
	if okMeta.Validate() != nil {
		t.Fatal("okMeta should validate")
	}
	bad := []Meta{
		{},
		{Title: "t"},
		{Title: "t", Property: "p"},
		{Title: "t", Property: "p", WhatBreaks: "w"},
		{Title: " ", Property: "p", WhatBreaks: "w", Target: "x"},
	}
	for i, m := range bad {
		if m.Validate() == nil {
			t.Fatalf("case %d should fail", i)
		}
	}
}

func TestCommitHash(t *testing.T) {
	a := address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	b := address("g1manfred47kzduec920z88wfr64ylksmdcedlf5")
	h := CommitHash("3,1,2", "0123456789abcdef", a, 7)
	if !ValidHash(h) {
		t.Fatalf("bad hash %q", h)
	}
	// Known vector, also asserted by the web app and the CLI.
	const want = "347159528c663a963c40cdcc423928669835f6718b8db50b37c7fb27a014034c"
	if h != want {
		t.Fatalf("vector mismatch: %s", h)
	}
	if h == CommitHash("3,1,2", "0123456789abcdef", b, 7) {
		t.Fatal("hash must bind the challenger")
	}
	if h == CommitHash("3,1,2", "0123456789abcdef", a, 8) {
		t.Fatal("hash must bind the claim")
	}
	if h == CommitHash("3,1,2", "0123456789abcdeg", a, 7) {
		t.Fatal("hash must bind the salt")
	}
	// Length prefixes stop field-boundary collisions.
	if CommitHash("a|1:b", "c", a, 1) == CommitHash("a", "b|1:c", a, 1) {
		t.Fatal("boundary collision")
	}
}

func TestDecode(t *testing.T) {
	xs, err := Ints(" 3, -1,2 ")
	if err != nil || len(xs) != 3 || xs[1] != -1 {
		t.Fatal("ints")
	}
	if xs, _ := Ints(""); len(xs) != 0 {
		t.Fatal("empty list")
	}
	if _, err := Ints("1,,2"); err == nil {
		t.Fatal("should reject")
	}
	if FormatInts([]int64{3, -1, 2}) != "3,-1,2" {
		t.Fatal("format")
	}
	if _, err := Fields("a|b", "|", 3); err == nil {
		t.Fatal("fields count")
	}
	if n, err := Uint("18446744073709551615"); err != nil || n != 18446744073709551615 {
		t.Fatal("uint")
	}
}
