package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	"github.com/gnolang/gno/gno.land/pkg/sdk/vm"
	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"
	"github.com/gnolang/gno/tm2/pkg/crypto/keys"
	"github.com/gnolang/gno/tm2/pkg/std"
	"golang.org/x/term"
)

// chain talks to one Gage registry on one chain.
type chain struct {
	cfg    *config
	client *gnoclient.Client
}

func dial(cfg *config) (*chain, error) {
	rpc, err := rpcclient.NewHTTPClient(cfg.remote)
	if err != nil {
		return nil, fmt.Errorf("cannot reach %s: %w", cfg.remote, err)
	}
	return &chain{cfg: cfg, client: &gnoclient.Client{RPCClient: rpc}}, nil
}

// ---- reads ----

// unquoteEval turns a vm/qeval result for a single string value,
// `("…" string)`, into the string.
func unquoteEval(res string) (string, error) {
	res = strings.TrimSpace(res)
	if !strings.HasPrefix(res, "(") || !strings.HasSuffix(res, " string)") {
		return "", fmt.Errorf("unexpected query result: %.80s", res)
	}
	return strconv.Unquote(res[1 : len(res)-len(" string)")])
}

// evalNumber parses a vm/qeval result for a single integer, `(12 int)`.
func evalNumber(res string) (int64, error) {
	res = strings.TrimSpace(res)
	f := strings.Fields(strings.Trim(res, "()"))
	if len(f) != 2 {
		return 0, fmt.Errorf("unexpected query result: %.80s", res)
	}
	return strconv.ParseInt(f[0], 10, 64)
}

func (c *chain) eval(expr string) (string, error) {
	res, _, err := c.client.QEval(c.cfg.registry, expr)
	if err != nil {
		return "", humanError(err)
	}
	return res, nil
}

// evalJSON evaluates a registry getter and decodes its JSON result into v.
func (c *chain) evalJSON(expr string, v any) error {
	res, err := c.eval(expr)
	if err != nil {
		return err
	}
	s, err := unquoteEval(res)
	if err != nil {
		return err
	}
	return json.Unmarshal([]byte(s), v)
}

// qfile returns a file of a package, or its file list when name is "".
func (c *chain) qfile(pkgPath, name string) (string, error) {
	data := pkgPath
	if name != "" {
		data += "/" + name
	}
	res, err := c.client.Query(gnoclient.QueryCfg{Path: "vm/qfile", Data: []byte(data)})
	if err != nil {
		return "", humanError(err)
	}
	return string(res.Response.Data), nil
}

func (c *chain) height() (int64, error) { return c.client.LatestBlockHeight() }

// blockTime estimates the seconds per block from recent blocks. It returns
// 0 when it cannot tell.
func (c *chain) blockTime() float64 {
	h, err := c.height()
	if err != nil || h < 3 {
		return 0
	}
	span := int64(200)
	if h-1 < span {
		span = h - 1
	}
	from := h - span
	ctx := context.Background()
	a, err1 := c.client.RPCClient.Block(ctx, &from)
	b, err2 := c.client.RPCClient.Block(ctx, &h)
	if err1 != nil || err2 != nil {
		return 0
	}
	return b.Block.Time.Sub(a.Block.Time).Seconds() / float64(span)
}

// Claim mirrors the registry's GetClaim JSON.
type Claim struct {
	ID            uint64 `json:"id"`
	Path          string `json:"path"`
	Author        string `json:"author"`
	Title         string `json:"title"`
	Target        string `json:"target"`
	State         string `json:"state"`
	Pot           int64  `json:"pot"`
	CreatedHeight int64  `json:"createdHeight"`
	OpenedHeight  int64  `json:"openedHeight"`
	OpenedTime    int64  `json:"openedTime"`
	Expiry        int64  `json:"expiry"`
	Backers       int    `json:"backers"`
	Commits       int    `json:"commits"`
	FailedTries   int    `json:"failedTries"`
	PanicsPass    bool   `json:"panicsPass"`
	Payout        int64  `json:"payout"`
	BrokenBy      string `json:"brokenBy"`
	BrokenHeight  int64  `json:"brokenHeight"`
	HeldHeight    int64  `json:"heldHeight"`
	Standing      int64  `json:"standing"`
	Height        int64  `json:"height"`

	Property     string `json:"property"`
	WhatBreaks   string `json:"whatBreaks"`
	InputFormat  string `json:"inputFormat"`
	SettleableAt int64  `json:"settleableAt"`
	BrokenInput  string `json:"brokenInput"`
	BrokenReason string `json:"brokenReason"`
	BrokenPanic  bool   `json:"brokenPanic"`
	BackerList   []struct {
		Address string `json:"address"`
		Amount  int64  `json:"amount"`
	} `json:"backerList"`
}

func (c *chain) claim(id uint64) (*Claim, error) {
	var cl Claim
	if err := c.evalJSON(fmt.Sprintf("GetClaim(%d)", id), &cl); err != nil {
		return nil, err
	}
	return &cl, nil
}

// TryResult mirrors the registry's Try JSON.
type TryResult struct {
	Broken   bool   `json:"broken"`
	Panicked bool   `json:"panicked"`
	Reason   string `json:"reason"`
}

func (c *chain) try(id uint64, input string) (*TryResult, error) {
	var r TryResult
	if err := c.evalJSON(fmt.Sprintf("Try(%d,%s)", id, strconv.Quote(input)), &r); err != nil {
		return nil, err
	}
	return &r, nil
}

// Params mirrors the registry's Params JSON (the fields the CLI uses).
type Params struct {
	MinStake     int64 `json:"minStake"`
	MinDuration  int64 `json:"minDuration"`
	RevealDelay  int64 `json:"revealDelay"`
	RevealWindow int64 `json:"revealWindow"`
}

func (c *chain) params() (*Params, error) {
	var p Params
	if err := c.evalJSON("Params()", &p); err != nil {
		return nil, err
	}
	return &p, nil
}

// ---- writes ----

// signer builds the signer from GAGE_MNEMONIC or from a gnokey key.
// Secrets are never printed.
func (c *chain) signer() error {
	if c.client.Signer != nil {
		return nil
	}
	if m := os.Getenv("GAGE_MNEMONIC"); m != "" {
		s, err := gnoclient.SignerFromBip39(m, c.cfg.chainID, "", 0, 0)
		if err != nil {
			return errors.New("GAGE_MNEMONIC is not a valid mnemonic")
		}
		c.client.Signer = s
		return nil
	}
	if c.cfg.key == "" {
		return errors.New("no signing key: pass --key <gnokey name> or set GAGE_MNEMONIC")
	}
	home := c.cfg.home
	if home == "" {
		home = defaultGnoHome()
	}
	kb, err := keys.NewKeyBaseFromDir(home)
	if err != nil {
		return fmt.Errorf("cannot open the gnokey keybase in %s: %w", home, err)
	}
	if _, err := kb.GetByNameOrAddress(c.cfg.key); err != nil {
		return fmt.Errorf("no key %q in %s (create one with 'gnokey add')", c.cfg.key, home)
	}
	pass, ok := os.LookupEnv("GAGE_PASSWORD")
	if !ok {
		if !term.IsTerminal(int(os.Stdin.Fd())) {
			return errors.New("set GAGE_PASSWORD, or run in a terminal to be asked for the key password")
		}
		fmt.Fprintf(os.Stderr, "Password for key %q: ", c.cfg.key)
		b, err := term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Fprintln(os.Stderr)
		if err != nil {
			return err
		}
		pass = string(b)
	}
	c.client.Signer = gnoclient.SignerFromKeybase{Keybase: kb, Account: c.cfg.key, Password: pass, ChainID: c.cfg.chainID}
	return nil
}

func defaultGnoHome() string {
	if h := os.Getenv("GNOHOME"); h != "" {
		return h
	}
	dir, err := os.UserConfigDir()
	if err != nil {
		return ".gno"
	}
	return dir + string(os.PathSeparator) + "gno"
}

// address returns the bech32 address of the signer.
func (c *chain) address() (string, error) {
	if err := c.signer(); err != nil {
		return "", err
	}
	info, err := c.client.Signer.Info()
	if err != nil {
		return "", err
	}
	return info.GetAddress().String(), nil
}

// txResult is what a registry call produced.
type txResult struct {
	Height int64
	Return string // the function's printed return value, if any
}

// call signs and broadcasts one call to the registry and waits for the block.
func (c *chain) call(fn string, sendUgnot int64, args ...string) (*txResult, error) {
	if err := c.signer(); err != nil {
		return nil, err
	}
	info, err := c.client.Signer.Info()
	if err != nil {
		return nil, err
	}
	var send std.Coins
	if sendUgnot > 0 {
		send = std.Coins{{Denom: "ugnot", Amount: sendUgnot}}
	}
	msg := vm.MsgCall{Caller: info.GetAddress(), Send: send, PkgPath: c.cfg.registry, Func: fn, Args: args}
	res, err := c.client.Call(gnoclient.BaseTxCfg{GasFee: c.cfg.gasFee, GasWanted: c.cfg.gasWanted}, msg)
	if err != nil {
		return nil, humanError(err)
	}
	return &txResult{Height: res.Height, Return: string(res.DeliverTx.Data)}, nil
}

var gageMsg = regexp.MustCompile(`gage: [^\n]*`)

// humanError pulls the registry's own message out of a long VM error log.
func humanError(err error) error {
	s := err.Error()
	if m := gageMsg.FindString(s); m != "" {
		return errors.New(strings.TrimPrefix(strings.TrimSpace(m), "gage: "))
	}
	switch {
	case strings.Contains(s, "connection refused"), strings.Contains(s, "no such host"):
		return errors.New("cannot reach the chain; check --remote")
	case strings.Contains(s, "out of gas"):
		return errors.New("the transaction ran out of gas; retry with a larger --gas-wanted")
	case strings.Contains(s, "insufficient funds"), strings.Contains(s, "insufficient coins"):
		return errors.New("the signing account does not have enough GNOT")
	case strings.Contains(s, "unknown address"), strings.Contains(s, "unknown account"):
		return errors.New("the signing account does not exist on this chain yet; fund it first")
	}
	if i := strings.Index(s, "\n"); i > 0 {
		s = s[:i]
	}
	if len(s) > 300 {
		s = s[:300] + "…"
	}
	return errors.New(s)
}

// blocksAndTime formats a number of blocks as "~2h 10m · 1,560 blocks".
func blocksAndTime(blocks int64, secPerBlock float64) string {
	b := commas(blocks) + " blocks"
	if blocks == 1 {
		b = "1 block"
	}
	if secPerBlock <= 0 {
		return b
	}
	return "~" + roughDuration(time.Duration(float64(blocks)*secPerBlock*float64(time.Second))) + " · " + b
}
