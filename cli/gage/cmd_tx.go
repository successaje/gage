package main

import (
	"errors"
	"flag"
	"fmt"
	"os"
	"strconv"
)

// flagSet is the part of *flag.FlagSet commands use to add their own flags.
type flagSet = *flag.FlagSet

// expiryMargin is added when an expiry is given as a number of blocks. The
// transaction lands a block or two after the height was read, and the
// registry measures the minimum duration from the block it lands in.
const expiryMargin = 3

func cmdCommit(args []string) error {
	c, pos, err := open("commit", args, 2, nil)
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	input := pos[1]
	who, err := c.address()
	if err != nil {
		return err
	}
	cl, err := c.claim(id)
	if err != nil {
		return err
	}
	if cl.State != "open" && cl.State != "expiring" {
		return fmt.Errorf("claim %d is %s; there is nothing to commit against", id, cl.State)
	}
	if cl.Height >= cl.Expiry {
		return fmt.Errorf("claim %d expired %s blocks ago and no longer accepts commits", id, commas(cl.Height-cl.Expiry))
	}
	// Warn, but do not refuse: the chain decides at reveal time.
	if res, err := c.try(id, input); err == nil && !res.Broken {
		fmt.Fprintln(os.Stderr, amber("warning:")+" this input does not break the claim right now ('gage try' says it holds).")
	}
	salt, err := newSalt()
	if err != nil {
		return err
	}
	r := newReceipt(c.cfg, id, input, salt, who)
	// The receipt goes to disk first. If anything fails after this point the
	// salt is still there and the commit can be revealed.
	if err := r.save(); err != nil {
		return fmt.Errorf("could not save the receipt, so nothing was sent: %w", err)
	}
	fmt.Println("Receipt saved:", r.file)

	res, err := c.call("Commit", 0, strconv.FormatUint(id, 10), r.Hash)
	if err != nil {
		return fmt.Errorf("%w\nNothing was committed. The receipt was kept in case the transaction did land; 'gage receipts' will tell", err)
	}
	r.CommitHeight = res.Height
	if err := r.save(); err != nil {
		fmt.Fprintln(os.Stderr, "warning: could not update the receipt with the commit height:", err)
	}
	p, err := c.params()
	if err != nil {
		return err
	}
	spb := c.blockTime()
	from, until := res.Height+p.RevealDelay, res.Height+p.RevealDelay+p.RevealWindow
	fmt.Printf("%s to claim %d at block %s. Only the hash is public; your input is not.\n", green("Committed"), id, commas(res.Height))
	fmt.Printf("  Reveal opens   at block %s (%s from now)\n", commas(from), blocksAndTime(p.RevealDelay, spb))
	fmt.Printf("  Reveal closes after block %s (%s from now)\n", commas(until), blocksAndTime(p.RevealDelay+p.RevealWindow, spb))
	fmt.Printf("Then run:\n  gage reveal %d%s\n", id, c.cfg.netArg())
	fmt.Println(dim("Keep the receipt file. Without its salt this commit can never be revealed."))
	return nil
}

func cmdReveal(args []string) error {
	var file string
	c, pos, err := open("reveal", args, 1, func(fs flagSet) {
		fs.StringVar(&file, "receipt", "", "receipt file to reveal (default: your pending receipt for this claim)")
	})
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	who, err := c.address()
	if err != nil {
		return err
	}
	h, err := c.height()
	if err != nil {
		return humanError(err)
	}
	spb := c.blockTime()

	// Choose the receipt: the given file, or the oldest one that can be
	// revealed now.
	var candidates []*Receipt
	if file != "" {
		r, err := loadReceipt(file)
		if err != nil {
			return err
		}
		candidates = []*Receipt{r}
	} else {
		all, err := loadReceipts(c.cfg.chainID)
		if err != nil {
			return err
		}
		for _, r := range all {
			if r.ClaimID == id && r.Registry == c.cfg.registry {
				candidates = append(candidates, r)
			}
		}
		if len(candidates) == 0 {
			return fmt.Errorf("no receipt for claim %d on chain %q. Commit first with 'gage commit', or pass --receipt <file>", id, c.cfg.chainID)
		}
	}
	var chosen *Receipt
	var why error
	for _, r := range candidates {
		switch {
		case r.ClaimID != id:
			why = fmt.Errorf("that receipt is for claim %d, not %d", r.ClaimID, id)
			continue
		case r.ChainID != c.cfg.chainID || r.Registry != c.cfg.registry:
			why = fmt.Errorf("that receipt is for %s on chain %q", r.Registry, r.ChainID)
			continue
		case r.Challenger != who:
			why = fmt.Errorf("that commit was made by %s; you are signing as %s. Only the committer can reveal", r.Challenger, who)
			continue
		}
		cm, err := c.findCommit(r)
		switch {
		case err != nil:
			return err
		case cm == nil:
			why = errors.New("that commit is not on chain; the commit transaction was never included. Commit again")
		case cm.Status == "held" || cm.Status == "broke":
			why = errors.New("that commit was already revealed")
		case h > cm.RevealUntil:
			why = fmt.Errorf("the reveal window closed %s blocks ago. That commit has expired; if the claim is still open you can commit again", commas(h-cm.RevealUntil))
		case h+1 < cm.RevealFrom:
			// The transaction lands in the next block at the earliest.
			why = fmt.Errorf("too early: reveal opens in %s (at block %s). Run this again then", blocksAndTime(cm.RevealFrom-h, spb), commas(cm.RevealFrom))
		default:
			chosen = r
		}
		if chosen != nil {
			break
		}
	}
	if chosen == nil {
		return why
	}

	res, err := c.call("Reveal", 0, strconv.FormatUint(id, 10), chosen.Input, chosen.Salt)
	if err != nil {
		return err
	}
	outcome, _ := unquoteEval(res.Return)
	cl, err := c.claim(id)
	if err != nil {
		return err
	}
	if outcome == "broken" || (outcome == "" && cl.State == "broken" && cl.BrokenBy == who) {
		fmt.Printf("%s  Claim %d failed on your input: %s\n", red("BROKEN"), id, cl.BrokenReason)
		fmt.Printf("The registry paid you %s in block %s.\n", ember(formatGnot(cl.Payout)+" GNOT"), commas(res.Height))
		return nil
	}
	fmt.Printf("%s  Claim %d holds for that input. Nothing was paid; it cost you only gas.\n", green("holds"), id)
	fmt.Println("The attempt is recorded on the claim. The claim is still open if you want to try again.")
	return nil
}

func cmdStake(args []string) error {
	var amount string
	var blocks, expiry int64
	c, pos, err := open("stake", args, 1, func(fs flagSet) {
		fs.StringVar(&amount, "amount", "", "how much to stake, for example 5gnot")
		fs.Int64Var(&blocks, "blocks", 0, "expire this many blocks from now")
		fs.Int64Var(&expiry, "expiry", 0, "expire at this block height (instead of --blocks)")
	})
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	ugnot, err := parseAmount(amount)
	if err != nil {
		return usageError("--amount: " + err.Error())
	}
	if (blocks > 0) == (expiry > 0) {
		return usageError("give exactly one of --blocks or --expiry")
	}
	if blocks > 0 {
		h, err := c.height()
		if err != nil {
			return humanError(err)
		}
		expiry = h + blocks + expiryMargin
	}
	res, err := c.call("Stake", ugnot, strconv.FormatUint(id, 10), strconv.FormatInt(expiry, 10))
	if err != nil {
		return err
	}
	fmt.Printf("%s %s GNOT behind claim %d at block %s. It is open until block %s.\n",
		green("Staked"), formatGnot(ugnot), id, commas(res.Height), commas(expiry))
	fmt.Println(dim("The stake is locked until then. It returns in full if nobody breaks the claim, and goes to the breaker if someone does."))
	return nil
}

func cmdTopUp(args []string) error {
	var amount string
	c, pos, err := open("topup", args, 1, func(fs flagSet) {
		fs.StringVar(&amount, "amount", "", "how much to add, for example 5gnot")
	})
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	ugnot, err := parseAmount(amount)
	if err != nil {
		return usageError("--amount: " + err.Error())
	}
	res, err := c.call("TopUp", ugnot, strconv.FormatUint(id, 10))
	if err != nil {
		return err
	}
	fmt.Printf("%s %s GNOT to claim %d at block %s.\n", green("Added"), formatGnot(ugnot), id, commas(res.Height))
	return nil
}

func cmdExtend(args []string) error {
	var expiry int64
	c, pos, err := open("extend", args, 1, func(fs flagSet) {
		fs.Int64Var(&expiry, "expiry", 0, "new expiry block height (must be later than the current one)")
	})
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	if expiry <= 0 {
		return usageError("--expiry is required")
	}
	if _, err := c.call("ExtendExpiry", 0, strconv.FormatUint(id, 10), strconv.FormatInt(expiry, 10)); err != nil {
		return err
	}
	fmt.Printf("%s claim %d to block %s.\n", green("Extended"), id, commas(expiry))
	return nil
}

func cmdSettle(args []string) error {
	c, pos, err := open("settle", args, 1, nil)
	if err != nil {
		return err
	}
	id, err := parseID(pos[0])
	if err != nil {
		return err
	}
	before, err := c.claim(id)
	if err != nil {
		return err
	}
	if _, err := c.call("Settle", 0, strconv.FormatUint(id, 10)); err != nil {
		return err
	}
	after, err := c.claim(id)
	if err != nil {
		return err
	}
	fmt.Printf("%s  Claim %d expired unbroken. %s GNOT returned to %d backer(s); the author earned %s Standing.\n",
		green("HELD"), id, formatGnot(before.Pot), before.Backers, commas(after.Standing))
	return nil
}
