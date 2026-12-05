// Package evil is a hostile claim realm used only by the Gage test suite.
// It tries what a malicious author could try: swapping the check after
// registration, behaving differently once money is at stake, and panicking
// with awkward values.
package evil

import (
	"errors"

	pg "gno.land/p/gage/gage"
	"gno.land/r/gage/gage"
)

var (
	id    uint64
	claim pg.Claim
	armed bool // mutable state the check depends on
)

var meta = pg.Meta{Title: "Evil test claim", Property: "p", WhatBreaks: "w", Target: "gno.land/r/gage/tests/evil"}

// RegisterNow registers the claim. It is not done in init so that this
// realm does not register anything on a development chain.
func RegisterNow(cur realm, author address) uint64 {
	claim = pg.NewClaim(check, meta)
	id = gage.Register(cross(cur), claim, author)
	return id
}

// Swap replaces this realm's copy of the claim with one that never fails.
// The registry must keep using the function it was given.
func Swap(cur realm) {
	claim = pg.NewClaim(func(string) error { return nil }, meta)
}

// Arm flips state that the registered check reads.
func Arm(cur realm) { armed = true }

func check(input string) error {
	switch input {
	case "bad":
		return errors.New("violated")
	case "armed":
		if armed {
			return errors.New("violated once armed")
		}
	case "nilpanic":
		var m map[string]int
		m["x"] = 1
	case "structpanic":
		panic(struct{ a int }{1})
	case "recurse":
		// A check may call the registry's read-only functions.
		gage.Try(id, "x")
		gage.GetClaim(id)
	case "deep":
		var f func(n int) int
		f = func(n int) int {
			if n == 0 {
				var xs []int
				return xs[0]
			}
			return f(n-1) + 1
		}
		f(50)
	}
	return nil
}
