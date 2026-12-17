package main

import (
	"flag"
	"math/rand"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestCommitHashVector(t *testing.T) {
	// The same vector is asserted by gno/p/gage and by the web app.
	got := commitHash("3,1,2", "0123456789abcdef", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", 7)
	const want = "347159528c663a963c40cdcc423928669835f6718b8db50b37c7fb27a014034c"
	if got != want {
		t.Fatalf("got %s, want %s", got, want)
	}
	if commitHash("a|1:b", "c", "g1x", 1) == commitHash("a", "b|1:c", "g1x", 1) {
		t.Fatal("field boundaries must not collide")
	}
}

func TestNewSalt(t *testing.T) {
	a, err := newSalt()
	if err != nil {
		t.Fatal(err)
	}
	b, _ := newSalt()
	if len(a) != 32 || a == b {
		t.Fatalf("salts must be 32 hex chars and differ: %q %q", a, b)
	}
}

func TestUnquoteEval(t *testing.T) {
	cases := map[string]string{
		`("holds" string)`: "holds",
		`("{\"broken\":true,\"reason\":\"a\\nb\"}" string)` + "\n": `{"broken":true,"reason":"a\nb"}`,
		`("" string)`:         "",
		`("é \t tab" string)`: "é \t tab",
	}
	for in, want := range cases {
		got, err := unquoteEval(in)
		if err != nil || got != want {
			t.Errorf("unquoteEval(%q) = %q, %v; want %q", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "(1 int)", `"x"`, `("x" string`} {
		if _, err := unquoteEval(bad); err == nil {
			t.Errorf("unquoteEval(%q) should fail", bad)
		}
	}
	if n, err := evalNumber("(42 uint64)\n"); err != nil || n != 42 {
		t.Errorf("evalNumber: %d %v", n, err)
	}
}

func TestGnotFormatting(t *testing.T) {
	format := map[int64]string{
		0: "0", 1: "0.000001", 1_000_000: "1", 1_500_000: "1.5", 1_250_000: "1.25",
		999_999: "0.999999", 1_234_567_000_000: "1,234,567", 12_345_670_000: "12,345.67", -2_500_000: "-2.5",
	}
	for in, want := range format {
		if got := formatGnot(in); got != want {
			t.Errorf("formatGnot(%d) = %q, want %q", in, got, want)
		}
	}
	parse := map[string]int64{
		"5gnot": 5_000_000, "2.5 GNOT": 2_500_000, "1500000ugnot": 1_500_000, "3": 3_000_000,
		"0.000001": 1, ".5gnot": 500_000, "1,000gnot": 1_000_000_000,
	}
	for in, want := range parse {
		if got, err := parseAmount(in); err != nil || got != want {
			t.Errorf("parseAmount(%q) = %d, %v; want %d", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "0", "-1gnot", "1.0000001", "abc", "0ugnot", "1.5ugnot", "99999999999999999999"} {
		if _, err := parseAmount(bad); err == nil {
			t.Errorf("parseAmount(%q) should fail", bad)
		}
	}
	// Round trip.
	for _, n := range []int64{1, 999_999, 1_000_000, 123_456_789_012} {
		if got, err := parseAmount(formatGnot(n)); err != nil || got != n {
			t.Errorf("round trip %d -> %d, %v", n, got, err)
		}
	}
}

func TestBlocksAndTime(t *testing.T) {
	if got := blocksAndTime(1560, 5); got != "~2h 10m · 1,560 blocks" {
		t.Error(got)
	}
	if got := blocksAndTime(1, 0); got != "1 block" {
		t.Error(got)
	}
	if got := roughDuration(26*time.Hour + 5*time.Minute); got != "1d 2h" {
		t.Error(got)
	}
}

func TestReceiptRoundTrip(t *testing.T) {
	t.Setenv("GAGE_HOME", t.TempDir())
	cfg := &config{chainID: "dev", registry: "gno.land/r/gage/gage"}
	r := newReceipt(cfg, 7, "3,1,2\n\"quoted\"\ttab", "0123456789abcdef0123456789abcdef", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	if err := r.save(); err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(receiptDir("dev"), "7-"+r.Hash[:8]+".json"); r.file != want {
		t.Fatalf("file %s, want %s", r.file, want)
	}
	if st, _ := os.Stat(r.file); st.Mode().Perm() != 0o600 {
		t.Fatalf("receipt must be private, got %v", st.Mode().Perm())
	}
	r.CommitHeight = 123
	if err := r.save(); err != nil {
		t.Fatal(err)
	}
	all, err := loadReceipts("dev")
	if err != nil || len(all) != 1 {
		t.Fatalf("loadReceipts: %v, %d", err, len(all))
	}
	got := *all[0]
	got.file, r.file = "", ""
	if got != *r {
		t.Fatalf("round trip changed the receipt:\n%+v\n%+v", got, *r)
	}

	// The documented JSON shape.
	b, _ := os.ReadFile(filepath.Join(receiptDir("dev"), "7-"+r.Hash[:8]+".json"))
	for _, key := range []string{`"version": 1`, `"chainId": "dev"`, `"registry":`, `"claimId": 7`, `"input":`, `"salt":`, `"hash":`, `"challenger":`, `"commitHeight": 123`, `"createdAt":`} {
		if !strings.Contains(string(b), key) {
			t.Errorf("receipt JSON lacks %s:\n%s", key, b)
		}
	}

	// A tampered receipt is refused.
	bad := strings.Replace(string(b), "3,1,2", "3,1,3", 1)
	file := filepath.Join(t.TempDir(), "bad.json")
	if err := os.WriteFile(file, []byte(bad), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := loadReceipt(file); err == nil {
		t.Fatal("a receipt whose hash does not match must be refused")
	}
	if rs, _ := loadReceipts("other-chain"); len(rs) != 0 {
		t.Fatal("receipts are kept per chain")
	}
}

func TestGenerators(t *testing.T) {
	for name, gen := range generators {
		a, b := rand.New(rand.NewSource(42)), rand.New(rand.NewSource(42))
		for i := 0; i < 300; i++ {
			x, y := gen(a), gen(b)
			if x != y {
				t.Fatalf("%s is not deterministic for a seed", name)
			}
			if len(x) > 4096 {
				t.Fatalf("%s made an input over the registry's limit", name)
			}
			switch name {
			case "ints", "pair":
				if x == "" {
					continue
				}
				parts := strings.Split(x, ",")
				if name == "pair" && len(parts) != 2 {
					t.Fatalf("pair made %q", x)
				}
				for _, p := range parts {
					if _, err := strconv.ParseInt(p, 10, 64); err != nil {
						t.Fatalf("%s made a non-integer in %q", name, x)
					}
				}
			case "lines":
				for _, l := range strings.Split(x, "\n") {
					if strings.Count(l, "\t") != 1 {
						t.Fatalf("lines made %q", x)
					}
				}
			case "ops":
				for _, op := range strings.Split(x, ";") {
					if f := strings.Fields(op); !(len(f) == 3 && f[0] == "m" || len(f) == 4 && f[0] == "t") {
						t.Fatalf("ops made %q", x)
					}
				}
			}
		}
	}
	// Duplicates and boundaries must actually show up.
	r := rand.New(rand.NewSource(1))
	dup, edge := false, false
	for i := 0; i < 200; i++ {
		x := genInts(r)
		parts := strings.Split(x, ",")
		seen := map[string]bool{}
		for _, p := range parts {
			dup = dup || seen[p]
			seen[p] = true
		}
		edge = edge || strings.Contains(x, "9223372036854775807") || strings.Contains(x, "-9223372036854775808")
	}
	if !dup || !edge {
		t.Fatalf("genInts should produce duplicates (%v) and int64 boundaries (%v)", dup, edge)
	}
}

func TestGuessGenerator(t *testing.T) {
	cases := map[string]string{
		"Comma-separated integers, for example 3,1,2. Up to 64 values.":            "ints",
		"Two integers separated by a comma, for example 9223372036854775807,1":     "pair",
		"Operations separated by ';'. Each is 'm ACCOUNT AMOUNT' (mint) or …":      "ops",
		"One pair per line, key and value separated by a TAB character. Up to 32.": "lines",
		"Any text": "text",
		"":         "text",
	}
	for in, want := range cases {
		if got := guessGenerator(in); got != want {
			t.Errorf("guessGenerator(%q) = %s, want %s", in, got, want)
		}
	}
}

// pred adapts a single-input predicate to the batch form minimise wants.
func pred(f func(string) bool) func([]string) ([]bool, error) {
	return func(cands []string) ([]bool, error) {
		out := make([]bool, len(cands))
		for i, c := range cands {
			out[i] = f(c)
		}
		return out, nil
	}
}

func TestMinimise(t *testing.T) {
	hasDup := func(s string) bool {
		seen := map[string]bool{}
		for _, p := range strings.Split(s, ",") {
			if _, err := strconv.ParseInt(p, 10, 64); err != nil {
				return false
			}
			if seen[p] {
				return true
			}
			seen[p] = true
		}
		return false
	}
	got, err := minimise("10,100,10,-6491492427730831313,100,7,100,-2,0,4844502683179409948", "ints", pred(hasDup))
	if err != nil || got != "0,0" {
		t.Fatalf("duplicates: got %q, %v", got, err)
	}

	// Breaks when the first number is at least 1000: shrinks to the edge.
	big := func(s string) bool {
		p := strings.Split(s, ",")
		a, err := strconv.ParseInt(p[0], 10, 64)
		return len(p) == 2 && err == nil && a >= 1000
	}
	if got, _ := minimise("9223372036854775807,-55", "pair", pred(big)); got != "1000,0" {
		t.Fatalf("threshold: got %q", got)
	}

	// Text: only the two characters that matter survive.
	needs := func(s string) bool { return strings.Contains(s, "=") && strings.Contains(s, ";") }
	if got, _ := minimise("ab=01 ;;x\\", "text", pred(needs)); got != "=;" {
		t.Fatalf("text: got %q", got)
	}

	// Lines: drops whole lines and then characters, keeps the TAB.
	line := func(s string) bool {
		for _, l := range strings.Split(s, "\n") {
			if strings.Count(l, "\t") != 1 {
				return false
			}
		}
		return strings.Contains(s, "\\")
	}
	if got, _ := minimise("a=\tb\n;\\\t;;\nab\t", "lines", pred(line)); got != "\\\t" {
		t.Fatalf("lines: got %q", got)
	}

	// An input that is already minimal is returned unchanged.
	if got, _ := minimise("", "ints", pred(func(string) bool { return true })); got != "" {
		t.Fatalf("empty: got %q", got)
	}
}

func TestSimplerAlwaysTerminates(t *testing.T) {
	for _, v := range boundaries {
		steps := 0
		for v != 0 {
			s := simpler(v)
			if len(s) == 0 {
				t.Fatalf("no simpler value for %d", v)
			}
			v = s[len(s)-1] // the slowest route: one step toward zero
			if steps++; steps > 5 && (v > 1000 || v < -1000) {
				break // far values are covered by the halving candidates
			}
		}
	}
	if len(simpler(0)) != 0 {
		t.Fatal("zero is already simplest")
	}
}

func TestParseInterleavedFlags(t *testing.T) {
	cfg := &config{}
	fs := newFlags("t", cfg)
	var n int
	fs.IntVar(&n, "runs", 0, "")
	fs.SetOutput(os.NewFile(0, os.DevNull))
	pos, err := parse(fs, []string{"3", "--runs", "9", "x", "--chain-id=onyx-1", "--", "-1,5", "--runs"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(pos, "|") != "3|x|-1,5|--runs" || n != 9 || cfg.chainID != "onyx-1" {
		t.Fatalf("pos=%v runs=%d chain=%s", pos, n, cfg.chainID)
	}
	if _, err := parse(flag.NewFlagSet("t", flag.ContinueOnError), []string{"-h"}); err != flag.ErrHelp {
		t.Fatalf("want ErrHelp, got %v", err)
	}
}

func TestShellQuote(t *testing.T) {
	cases := map[string]string{"2,2": "2,2", "": "''", "a b": "'a b'", "it's": `'it'\''s'`, "k\tv\nx": `$'k\tv\nx'`}
	for in, want := range cases {
		if got := shellQuote(in); got != want {
			t.Errorf("shellQuote(%q) = %s, want %s", in, got, want)
		}
	}
}

func TestHumanError(t *testing.T) {
	long := "deliver transaction failed: log:msg:0,success:false,log:--= Error =--\nData: gage: too early, reveal opens in 2 blocks\nMsg Traces:\n..."
	if got := humanError(errString(long)).Error(); got != "too early, reveal opens in 2 blocks" {
		t.Fatal(got)
	}
	if got := humanError(errString("dial tcp 127.0.0.1:1: connect: connection refused")).Error(); !strings.Contains(got, "--remote") {
		t.Fatal(got)
	}
}

type errString string

func (e errString) Error() string { return string(e) }

func TestScaffold(t *testing.T) {
	const author = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"
	for tmpl := range templateText {
		s, err := newScaffold("myclaim", tmpl, "alice", "gno.land/p/alice/mysort", author, "gage")
		if err != nil {
			t.Fatal(err)
		}
		files, err := s.render(tmpl)
		if err != nil {
			t.Fatalf("%s: %v", tmpl, err)
		}
		src := files["myclaim.gno"]
		for _, want := range []string{
			"package myclaim", `pg "gno.land/p/gage/gage"`, `"gno.land/r/gage/gage"`,
			`const Author = address("` + author + `")`, "func init(cur realm)",
			"gage.Register(cross(cur), pg.NewClaim(check, pg.Meta{", "func ClaimID() uint64", "func check(input string) error",
		} {
			if !strings.Contains(src, want) {
				t.Errorf("%s template lacks %q", tmpl, want)
			}
		}
		if files["gnomod.toml"] != "module = \"gno.land/r/alice/myclaim\"\ngno = \"0.9\"\n" {
			t.Errorf("gnomod: %q", files["gnomod.toml"])
		}
		if !strings.Contains(files["myclaim_test.gno"], "gage.Try(ClaimID(), input)") {
			t.Errorf("%s test file", tmpl)
		}
		if strings.Contains(src+files["myclaim_test.gno"], "{{") {
			t.Errorf("%s has unrendered template syntax", tmpl)
		}
	}
	bad := [][5]string{
		{"Bad", "blank", "alice", "gno.land/p/a/b", author},
		{"ok", "nope", "alice", "gno.land/p/a/b", author},
		{"ok", "blank", "", "gno.land/p/a/b", author},
		{"ok", "blank", "alice", "not a path", author},
		{"ok", "blank", "alice", "gno.land/p/a/b", "g1short"},
	}
	for _, b := range bad {
		if _, err := newScaffold(b[0], b[1], b[2], b[3], b[4], "gage"); err == nil {
			t.Errorf("newScaffold%v should fail", b)
		}
	}
}

func TestHarnessQuotesInputs(t *testing.T) {
	ws := &workspace{pkgName: "x", ifacePath: "gno.land/p/gage/gage", fn: "check", panicsPass: true}
	h := ws.harness([]string{"a\"b", "line\nbreak", "tab\t"})
	for _, want := range []string{`"a\"b",`, `"line\nbreak",`, `"tab\t",`, "gagefuzzpg.NewClaim(check, ", ", gagefuzzpg.PanicsPass)", "package x"} {
		if !strings.Contains(h, want) {
			t.Errorf("harness lacks %q", want)
		}
	}
}

func TestNetworkPresets(t *testing.T) {
	for _, k := range []string{"GAGE_NETWORK", "GAGE_REMOTE", "GAGE_CHAIN_ID", "GAGE_REGISTRY"} {
		t.Setenv(k, "")
	}
	parseCfg := func(args ...string) (config, error) {
		var cfg config
		_, err := parse(newFlags("test", &cfg), args)
		return cfg, err
	}

	cfg, err := parseCfg()
	if err != nil || cfg.chainID != "dev" || cfg.registry != "gno.land/r/gage/gage" {
		t.Fatalf("default: %+v %v", cfg, err)
	}
	cfg, err = parseCfg("--network", "mainnet", "2")
	if err != nil || cfg.chainID != "gnoland-1" || cfg.remote != "https://rpc.gno.land:443" || cfg.registry != deployedRegistry {
		t.Fatalf("mainnet: %+v %v", cfg, err)
	}
	// A later flag overrides one field of the preset.
	cfg, _ = parseCfg("--network", "onyx", "--remote", "http://example.test")
	if cfg.chainID != "onyx-1" || cfg.remote != "http://example.test" {
		t.Fatalf("override: %+v", cfg)
	}
	if got := cfg.netArg(); got != "" {
		t.Fatalf("a customised preset is not that preset: %q", got)
	}
	cfg, _ = parseCfg("--network", "mainnet")
	if got := cfg.netArg(); got != " --network mainnet" {
		t.Fatalf("netArg: %q", got)
	}
	if _, err = parseCfg("--network", "nope"); err == nil {
		t.Fatal("unknown network accepted")
	}

	t.Setenv("GAGE_NETWORK", "mainnet")
	cfg, _ = parseCfg()
	if cfg.chainID != "gnoland-1" {
		t.Fatalf("GAGE_NETWORK: %+v", cfg)
	}
	t.Setenv("GAGE_CHAIN_ID", "other")
	cfg, _ = parseCfg()
	if cfg.chainID != "other" || cfg.registry != deployedRegistry {
		t.Fatalf("env override: %+v", cfg)
	}
}
