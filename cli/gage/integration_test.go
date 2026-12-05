//go:build integration

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// devMnemonic is gnodev's well-known, publicly documented "test1" key. It
// holds funds only on local development chains. Never use it anywhere else.
const devMnemonic = "source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"

const devAddr = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"

// TestBreakTheBuggySortOnGnodev starts its own gnodev, then stakes behind
// the buggy quicksort example, finds a counterexample with the fuzzer,
// commits, waits, reveals and checks the payout.
//
//	go test -tags integration -run Gnodev -v .
func TestBreakTheBuggySortOnGnodev(t *testing.T) {
	for _, bin := range []string{"gnodev", "gno"} {
		if _, err := exec.LookPath(bin); err != nil {
			t.Skipf("%s is not installed", bin)
		}
	}
	gnoDir, err := filepath.Abs(filepath.Join("..", "..", "gno"))
	if err != nil {
		t.Fatal(err)
	}
	port := os.Getenv("GAGE_IT_PORT")
	if port == "" {
		port = "36657"
	}
	root, err := exec.Command("gno", "env", "GNOROOT").Output()
	if err != nil {
		t.Fatal(err)
	}
	node := exec.Command("gnodev", "local", "-no-web", "-empty-blocks", "-node-rpc-listener", "127.0.0.1:"+port)
	node.Dir = gnoDir
	node.Env = append(os.Environ(), "GNOROOT="+strings.TrimSpace(string(root)))
	logFile, _ := os.Create(filepath.Join(t.TempDir(), "gnodev.log"))
	node.Stdout, node.Stderr = logFile, logFile
	if err := node.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { // stop only the node this test started
		node.Process.Kill()
		node.Wait()
	})

	t.Setenv("GAGE_REMOTE", "http://127.0.0.1:"+port)
	t.Setenv("GAGE_CHAIN_ID", "dev")
	t.Setenv("GAGE_MNEMONIC", devMnemonic)
	t.Setenv("GAGE_HOME", t.TempDir())

	cfg := &config{}
	newFlags("it", cfg).Parse(nil)
	c, err := dial(cfg)
	if err != nil {
		t.Fatal(err)
	}

	// Wait for the chain, then look the example up by its realm path:
	// ids depend on load order.
	var id uint64
	deadline := time.Now().Add(90 * time.Second)
	for id == 0 {
		if time.Now().After(deadline) {
			b, _ := os.ReadFile(logFile.Name())
			t.Fatalf("gnodev did not come up:\n%s", b)
		}
		if res, err := c.eval(`ClaimIDByPath("gno.land/r/gage/examples/quicksortclaim")`); err == nil {
			n, _ := evalNumber(res)
			id = uint64(n)
		}
		time.Sleep(500 * time.Millisecond)
	}
	ids := fmt.Sprint(id)

	run := func(name string, f func([]string) error, args ...string) error {
		t.Helper()
		err := f(args)
		t.Logf("gage %s %s -> %v", name, strings.Join(args, " "), err)
		return err
	}
	balance := func() int64 {
		if _, err := c.address(); err != nil {
			t.Fatal(err)
		}
		info, _ := c.client.Signer.Info()
		coins, _, err := c.client.QueryBalance(info.GetAddress())
		if err != nil {
			t.Fatal(err)
		}
		return coins.AmountOf("ugnot")
	}

	if err := run("stake", cmdStake, ids, "--amount", "25gnot", "--blocks", "5000"); err != nil {
		t.Fatal(err)
	}
	cl, err := c.claim(id)
	if err != nil || cl.State != "open" || cl.Pot != 25_000_000 || cl.Author != devAddr {
		t.Fatalf("after stake: %+v, %v", cl, err)
	}

	if err := run("try", cmdTry, ids, "3,1,2"); err != nil {
		t.Fatalf("3,1,2 should hold: %v", err)
	}
	if err := run("try", cmdTry, ids, "2,2"); err != errBroken {
		t.Fatalf("2,2 should break: %v", err)
	}
	if err := run("try --local", cmdTry, ids, "--local", "2,2"); err != errBroken {
		t.Fatalf("2,2 should break locally: %v", err)
	}
	if err := run("fuzz", cmdFuzz, ids, "--seed", "7", "--runs", "500"); err != errBroken {
		t.Fatalf("the fuzzer should break the buggy sort: %v", err)
	}

	if err := run("commit", cmdCommit, ids, "2,2"); err != nil {
		t.Fatal(err)
	}
	rs, _ := loadReceipts("dev")
	if len(rs) != 1 || rs[0].CommitHeight == 0 || rs[0].Input != "2,2" || rs[0].Challenger != devAddr {
		t.Fatalf("receipt: %+v", rs)
	}
	// Revealing straight away is refused with a human message.
	if err := run("reveal", cmdReveal, ids); err == nil || !strings.Contains(err.Error(), "too early") {
		t.Fatalf("want a 'too early' error, got %v", err)
	}
	p, err := c.params()
	if err != nil {
		t.Fatal(err)
	}
	for h, _ := c.height(); h+1 < rs[0].CommitHeight+p.RevealDelay; h, _ = c.height() {
		time.Sleep(300 * time.Millisecond)
	}

	before := balance()
	if err := run("reveal", cmdReveal, ids); err != nil {
		t.Fatal(err)
	}
	cl, _ = c.claim(id)
	if cl.State != "broken" || cl.Payout != 25_000_000 || cl.BrokenBy != devAddr || cl.BrokenInput != "2,2" {
		t.Fatalf("after reveal: %+v", cl)
	}
	// The challenger received the whole pot. Their balance rises by a
	// little less: the reveal transaction costs its fee (100000 ugnot) and
	// a storage deposit for the bytes it adds to the registry's state.
	if got := balance() - before; got > 25_000_000-100_000 || got < 24_000_000 {
		t.Fatalf("balance moved by %d ugnot, want the 25 GNOT pot minus fee and storage deposit", got)
	}
	if err := run("reveal", cmdReveal, ids); err == nil || !strings.Contains(err.Error(), "already revealed") {
		t.Fatalf("second reveal: %v", err)
	}
	if err := run("status", cmdStatus, ids); err != nil {
		t.Fatal(err)
	}
	if err := run("receipts", cmdReceipts); err != nil {
		t.Fatal(err)
	}
	if err := run("list", cmdList, "--state", "broken"); err != nil {
		t.Fatal(err)
	}
}
