package gage

import (
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"

	pg "gno.land/p/gage/gage"
)

func TestBadgeSnapshot(cur realm, t *testing.T) {
	seq++
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/badge"))
	id := Register(cross(cur), pg.NewClaim(breaksOn("bad"), meta("Badge")), alice)
	uassert.Equal(t,
		`<svg xmlns="http://www.w3.org/2000/svg" width="154" height="20" role="img" aria-label="Gage: not staked yet"><title>Gage: not staked yet</title><clipPath id="r"><rect width="154" height="20" rx="4"/></clipPath><g clip-path="url(#r)"><rect width="46" height="20" fill="#12151A"/><rect x="46" width="108" height="20" fill="#8A94A3"/></g><g font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="23" y="14" fill="#E8ECF1">gage</text><text x="100" y="14" fill="#0B0D10">not staked yet</text></g></svg>`,
		Render("badge/"+u(id)))

	testing.SetRealm(user(alice))
	fund(500 * gnot1)
	Stake(cross(cur), id, height()+1000)
	uassert.True(t, strings.Contains(BadgeSVG(id), ">500 GNOT · unbroken<"), BadgeSVG(id))
	uassert.True(t, strings.Contains(BadgeSVG(999999), "unknown claim"))
	uassert.True(t, strings.Contains(Render("badge/x"), "unknown claim"))
}

func TestGnotFormatting(t *testing.T) {
	cases := map[int64]string{
		0: "0", 1_000_000: "1", 1_500_000: "1.5", 1_250_000: "1.25", 1_050_000: "1.05",
		999_999: "0.99", 1_234_567_000_000: "1,234,567", 12_345_670_000: "12,345.67",
	}
	for in, want := range cases {
		uassert.Equal(t, want, gnot(in))
	}
}

func TestRenderClaimPage(cur realm, t *testing.T) {
	seq++
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/page"))
	m := pg.Meta{
		Title:      "Sort is [stable](http://evil) | ok",
		Property:   "Always <b>sorted</b>",
		WhatBreaks: "An unsorted ![img](x) output",
		Target:     "gno.land/p/test/sort",
	}
	id := Register(cross(cur), pg.NewClaim(breaksOn("bad"), m), alice)
	page := Render("claim/" + u(id))

	// Author text is escaped: no live links, images, HTML or table breaks.
	uassert.True(t, strings.Contains(page, `# Sort is \[stable\](http://evil) \| ok`), page)
	uassert.True(t, strings.Contains(page, `Always &lt;b&gt;sorted&lt;/b&gt;`), page)
	uassert.True(t, strings.Contains(page, `An unsorted \!\[img\](x) output`), page)
	// The source link comes first, and the page says the claim is unstaked.
	uassert.True(t, strings.Contains(page, `(/r/test/page$source)`), page)
	uassert.True(t, strings.Contains(page, "| State | pending |"))
	uassert.True(t, strings.Contains(page, "## Not staked yet"))
	uassert.True(t, strings.Contains(page, "| Panics | count as breaks |"))

	testing.SetRealm(user(alice))
	fund(3 * gnot1)
	Stake(cross(cur), id, height()+1000)
	page = Render("claim/" + u(id))
	uassert.True(t, strings.Contains(page, "| State | open |"))
	uassert.True(t, strings.Contains(page, "| Pot | 3 GNOT |"))
	uassert.True(t, strings.Contains(page, `gno.land/r/gage/gage.Try(`+u(id)+`,"<input>")`), page)

	testing.SetRealm(user(bob))
	Commit(cross(cur), id, pg.CommitHash("bad", salt, bob, id))
	testing.SkipHeights(RevealDelay)
	testing.SetRealm(user(bob))
	Reveal(cross(cur), id, "bad", salt)
	page = Render("claim/" + u(id))
	uassert.True(t, strings.Contains(page, "| State | broken |"))
	uassert.True(t, strings.Contains(page, "who was paid **3 GNOT**"))
	uassert.True(t, strings.Contains(page, "```\nbad\n```"))
}

func TestRenderIndexPages(cur realm, t *testing.T) {
	home := Render("")
	uassert.True(t, strings.HasPrefix(home, "# Gage\n\n**Stake on your code. The chain pays whoever breaks it.**"))
	uassert.True(t, strings.Contains(home, "| At stake | Open | Broken | Held | Paid to breakers |"))
	uassert.True(t, strings.Contains(home, "[Overview](/r/gage/gage) · [Held](/r/gage/gage:held) · [Breakers](/r/gage/gage:breakers)"))
	uassert.True(t, strings.HasPrefix(Render("held"), "# Held claims"))
	uassert.True(t, strings.HasPrefix(Render("breakers"), "# Breakers"))
	uassert.True(t, strings.Contains(Render("breakers"), "| Rank | Breaker | Claims broken | GNOT earned |"))
	uassert.True(t, strings.Contains(Render("author/"+alice.String()), "**Standing:**"))
	uassert.True(t, strings.Contains(Render("author/g1nobody"), "has not registered a claim"))
	uassert.True(t, strings.HasPrefix(Render("claim/0"), "# Claim not found"))
	uassert.True(t, strings.HasPrefix(Render("nope"), "# Not found"))
}
