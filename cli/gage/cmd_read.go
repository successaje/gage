package main

import (
	"fmt"
	"strconv"
	"strings"
)

func parseID(s string) (uint64, error) {
	id, err := strconv.ParseUint(strings.TrimPrefix(s, "#"), 10, 64)
	if err != nil || id == 0 {
		return 0, usageError("claim id must be a positive number, got " + strconv.Quote(s))
	}
	return id, nil
}

// open parses the flags, expects n positional arguments and dials the chain.
func open(name string, args []string, n int, extra func(fs flagSet)) (*chain, []string, error) {
	cfg := &config{}
	fs := newFlags(name, cfg)
	if extra != nil {
		extra(fs)
	}
	pos, err := parse(fs, args)
	if err != nil {
		return nil, nil, err
	}
	if len(pos) != n {
		return nil, nil, usageError(fmt.Sprintf("expected %d argument(s), got %d", n, len(pos)))
	}
	c, err := dial(cfg)
	return c, pos, err
}

func cmdStatus(args []string) error {
	c, pos, err := open("status", args, 1, nil)
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	cl, err := c.claim(id)
	if err != nil {
		return err
	}
	printClaim(cl, c.blockTime())
	return nil
}

func printClaim(cl *Claim, spb float64) {
	row := func(k, v string) { fmt.Printf("  %-12s %s\n", dim(k), v) }
	fmt.Printf("\n%s  %s\n\n", stateLabel(cl.State), bold(cl.Title))
	switch cl.State {
	case "broken":
		row("Paid out", ember(formatGnot(cl.Payout)+" GNOT")+" to "+cl.BrokenBy+" at block "+commas(cl.BrokenHeight))
	case "pending":
		row("Pot", "not staked yet")
	default:
		row("Pot", ember(formatGnot(cl.Pot)+" GNOT"))
	}
	switch cl.State {
	case "open", "expiring":
		if left := cl.Expiry - cl.Height; left > 0 {
			row("Expires in", blocksAndTime(left, spb)+dim(" (block "+commas(cl.Expiry)+")"))
		} else if wait := cl.SettleableAt - cl.Height; wait > 0 {
			row("Expired", "settleable in "+blocksAndTime(wait, spb))
		} else {
			row("Expired", "ready to settle: gage settle "+strconv.FormatUint(cl.ID, 10))
		}
	case "held":
		row("Held", "stakes returned at block "+commas(cl.HeldHeight)+", "+commas(cl.Standing)+" Standing earned")
	}
	row("Author", cl.Author)
	row("Target", cl.Target)
	row("Source", cl.Path)
	if cl.InputFormat != "" {
		row("Input", cl.InputFormat)
	}
	if cl.PanicsPass {
		row("Panics", amber("do NOT count as breaks (the author opted out)"))
	} else {
		row("Panics", "count as breaks")
	}
	row("Attempts", fmt.Sprintf("%d commits, %d failed reveals", cl.Commits, cl.FailedTries))

	fmt.Printf("\n  %s\n%s\n", bold("Property"), wrap(cl.Property, "  ", 76))
	fmt.Printf("\n  %s\n%s\n", bold("What would break this?"), wrap(cl.WhatBreaks, "  ", 76))

	if len(cl.BackerList) > 0 && cl.State != "broken" {
		fmt.Printf("\n  %s\n", bold("Backers"))
		for _, b := range cl.BackerList {
			who := b.Address
			if who == cl.Author {
				who += dim("  author")
			}
			fmt.Printf("  %12s GNOT  %s\n", formatGnot(b.Amount), who)
		}
	}
	if cl.State == "broken" {
		fmt.Printf("\n  %s\n  %s\n  %s %s\n", bold("Counterexample"), strconv.Quote(cl.BrokenInput), dim("Reason:"), cl.BrokenReason)
	}
	fmt.Println()
}

func cmdList(args []string) error {
	state := ""
	c, _, err := open("list", args, 0, func(fs flagSet) {
		fs.StringVar(&state, "state", "", "filter: open, expiring, broken, held or pending (default: all staked claims)")
	})
	if err != nil {
		return err
	}
	var all []Claim
	var total int
	for offset := 0; ; offset += 100 {
		var page struct {
			Total int     `json:"total"`
			Items []Claim `json:"items"`
		}
		if err := c.evalJSON(fmt.Sprintf("ListClaims(%s,%d,100)", strconv.Quote(state), offset), &page); err != nil {
			return err
		}
		all = append(all, page.Items...)
		total = page.Total
		if offset+100 >= total {
			break
		}
	}
	if len(all) == 0 {
		fmt.Println("No claims match.")
		return nil
	}
	spb := c.blockTime()
	fmt.Printf("%s\n", dim(fmt.Sprintf("%-4s %-9s %14s  %-26s %s", "ID", "STATE", "GNOT", "EXPIRES IN", "TITLE")))
	for _, cl := range all {
		gnot, left := formatGnot(cl.Pot), "–"
		if cl.State == "broken" {
			gnot = formatGnot(cl.Payout)
		}
		if cl.State == "open" || cl.State == "expiring" {
			if d := cl.Expiry - cl.Height; d > 0 {
				left = blocksAndTime(d, spb)
			} else {
				left = "expired"
			}
		}
		// Pad before colouring so escape codes do not break alignment.
		st := fmt.Sprintf("%-9s", strings.ToUpper(cl.State))
		st = strings.Replace(st, strings.ToUpper(cl.State), stateLabel(cl.State), 1)
		fmt.Printf("%-4d %s %14s  %-26s %s\n", cl.ID, st, gnot, left, cl.Title)
	}
	return nil
}

func cmdTry(args []string) error {
	var local bool
	var fn, dir string
	c, pos, err := open("try", args, 2, func(fs flagSet) {
		fs.BoolVar(&local, "local", false, "run the claim on this machine with 'gno test' instead of querying the chain")
		fs.StringVar(&fn, "func", "check", "with --local: name of the check function in the claim realm")
		fs.StringVar(&dir, "dir", "", "with --local: a local claim directory instead of the deployed source")
	})
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	var res *TryResult
	if local {
		ws, err := prepareWorkspace(c, id, dir, fn)
		if err != nil {
			return err
		}
		out, err := ws.run([]string{pos[1]})
		if err != nil {
			return err
		}
		res = &out[0]
	} else if res, err = c.try(id, pos[1]); err != nil {
		return err
	}
	if !res.Broken {
		note := ""
		if res.Panicked {
			note = " (the check panicked, but this claim opted out of panics counting as breaks)"
		}
		fmt.Println(green("holds") + note)
		return nil
	}
	fmt.Printf("%s  %s\n", red("BROKEN"), res.Reason)
	fmt.Printf("This input breaks the claim. To claim the pot:\n  gage commit %d%s -- %s\n", id, c.cfg.netArg(), shellQuote(pos[1]))
	return errBroken
}

// shellQuote quotes s for a POSIX shell.
func shellQuote(s string) string {
	if s != "" && strings.IndexFunc(s, func(r rune) bool {
		return !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || strings.ContainsRune(",._-+=/:", r))
	}) < 0 {
		return s
	}
	if strings.ContainsAny(s, "\n\t\r") {
		// ANSI-C quoting keeps control characters visible and copyable.
		q := strconv.Quote(s)
		return "$'" + strings.ReplaceAll(q[1:len(q)-1], "'", `\'`) + "'"
	}
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

func cmdReceipts(args []string) error {
	c, _, err := open("receipts", args, 0, nil)
	if err != nil {
		return err
	}
	rs, err := loadReceipts(c.cfg.chainID)
	if err != nil {
		return err
	}
	if len(rs) == 0 {
		fmt.Printf("No receipts for chain %q in %s.\n", c.cfg.chainID, receiptDir(c.cfg.chainID))
		return nil
	}
	h, herr := c.height()
	spb := c.blockTime()
	for _, r := range rs {
		status := dim("chain unreachable")
		if herr == nil {
			status = receiptStatus(c, r, h, spb)
		}
		fmt.Printf("claim %-4d %s  %-28s %s\n", r.ClaimID, r.Hash[:8], truncate(strconv.Quote(r.Input), 28), status)
	}
	fmt.Println(dim("\nFiles are in " + receiptDir(c.cfg.chainID)))
	return nil
}

func receiptStatus(c *chain, r *Receipt, h int64, spb float64) string {
	if r.Registry != c.cfg.registry {
		return dim("for another registry: " + r.Registry)
	}
	cm, err := c.findCommit(r)
	switch {
	case err != nil:
		return dim(err.Error())
	case cm == nil:
		return dim("not on chain (the commit was never included)")
	case cm.Status == "broke":
		return green("revealed: broke the claim")
	case cm.Status == "held":
		return dim("revealed: the claim held")
	case cm.Status == "expired":
		return dim(fmt.Sprintf("expired: reveal window closed %s blocks ago", commas(h-cm.RevealUntil)))
	case h < cm.RevealFrom:
		return amber("reveal opens in " + blocksAndTime(cm.RevealFrom-h, spb))
	}
	return ember(fmt.Sprintf("ready: gage reveal %d  (%s left)", r.ClaimID, blocksAndTime(cm.RevealUntil-h+1, spb)))
}

func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n-1]) + "…"
}
