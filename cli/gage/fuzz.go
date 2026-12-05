package main

import (
	"fmt"
	"math"
	"math/rand"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// ---- generators ----

// A generator produces one random input.
type generator func(r *rand.Rand) string

var generators = map[string]generator{
	"ints":  genInts,
	"pair":  genPair,
	"ops":   genOps,
	"lines": genLines,
	"text":  genText,
}

// boundary values that break arithmetic and comparison code most often.
var boundaries = []int64{0, 1, -1, 2, -2, 3, 10, 100, math.MaxInt64, math.MinInt64, math.MaxInt64 - 1, math.MinInt64 + 1, math.MaxInt32, math.MinInt32, 1 << 62}

func genInt(r *rand.Rand) int64 {
	switch r.Intn(4) {
	case 0:
		return boundaries[r.Intn(len(boundaries))]
	case 1:
		return r.Int63() - r.Int63()
	}
	return int64(r.Intn(21) - 10)
}

// genInts makes a short comma-separated list with plenty of duplicates.
func genInts(r *rand.Rand) string {
	n := r.Intn(9)
	if r.Intn(10) == 0 {
		n = r.Intn(40)
	}
	xs := make([]string, n)
	var prev []int64
	for i := range xs {
		v := genInt(r)
		if len(prev) > 0 && r.Intn(3) == 0 {
			v = prev[r.Intn(len(prev))]
		}
		prev = append(prev, v)
		xs[i] = strconv.FormatInt(v, 10)
	}
	return strings.Join(xs, ",")
}

func genPair(r *rand.Rand) string {
	return strconv.FormatInt(genInt(r), 10) + "," + strconv.FormatInt(genInt(r), 10)
}

// genOps makes ledger-style operations: "m ACCOUNT N" and "t FROM TO N".
func genOps(r *rand.Rand) string {
	accounts := []string{"a", "b", "c"}
	acct := func() string { return accounts[r.Intn(len(accounts))] }
	n := r.Intn(8) + 1
	ops := make([]string, n)
	for i := range ops {
		amt := strconv.FormatInt(genInt(r), 10)
		if r.Intn(2) == 0 {
			ops[i] = "m " + acct() + " " + amt
		} else {
			ops[i] = "t " + acct() + " " + acct() + " " + amt
		}
	}
	return strings.Join(ops, ";")
}

const specials = `=;\ab "'\,:`

func genWord(r *rand.Rand) string {
	n := r.Intn(5)
	b := make([]byte, n)
	for i := range b {
		b[i] = specials[r.Intn(len(specials))]
	}
	return string(b)
}

// genLines makes "key<TAB>value" lines full of delimiter characters.
func genLines(r *rand.Rand) string {
	n := r.Intn(4) + 1
	lines := make([]string, n)
	for i := range lines {
		lines[i] = genWord(r) + "\t" + genWord(r)
	}
	return strings.Join(lines, "\n")
}

func genText(r *rand.Rand) string {
	const alphabet = "ab01 -_.,;:=/\\\"'()[]{}<>\t\n%é"
	rs := []rune(alphabet)
	n := r.Intn(12)
	out := make([]rune, n)
	for i := range out {
		out[i] = rs[r.Intn(len(rs))]
	}
	return string(out)
}

// guessGenerator picks a generator from a claim's input-format text.
func guessGenerator(format string) string {
	f := strings.ToLower(format)
	switch {
	case strings.Contains(f, "two integers"), strings.Contains(f, "pair of integers"):
		return "pair"
	case strings.Contains(f, "integers"), strings.Contains(f, "ints"):
		return "ints"
	case strings.Contains(f, "operations"):
		return "ops"
	case strings.Contains(f, "tab"), strings.Contains(f, "per line"):
		return "lines"
	}
	return "text"
}

// ---- minimiser ----

var numberRe = regexp.MustCompile(`-?\d+`)

// separators used to split an input into removable elements, per generator.
var separators = map[string]string{"ints": ",", "pair": ",", "ops": ";", "lines": "\n", "text": ""}

// minimise shrinks a breaking input while it keeps breaking. breaks reports,
// for each candidate, whether it still breaks the claim.
func minimise(input, kind string, breaks func([]string) ([]bool, error)) (string, error) {
	// accept runs the candidates and returns the first that still breaks.
	accept := func(cands []string) (string, bool, error) {
		if len(cands) == 0 {
			return "", false, nil
		}
		res, err := breaks(cands)
		if err != nil {
			return "", false, err
		}
		for i, ok := range res {
			if ok {
				return cands[i], true, nil
			}
		}
		return "", false, nil
	}
	sep := separators[kind]
	for round := 0; round < 200; round++ {
		var cands []string
		// 1. Drop one element (or one half) at a time.
		parts := strings.Split(input, sep) // sep "" splits into characters
		if len(parts) > 3 {
			half := len(parts) / 2
			cands = append(cands, strings.Join(parts[:half], sep), strings.Join(parts[half:], sep))
		}
		if len(parts) > 1 {
			for i := range parts {
				rest := append(append([]string{}, parts[:i]...), parts[i+1:]...)
				cands = append(cands, strings.Join(rest, sep))
			}
		} else if input != "" {
			cands = append(cands, "")
		}
		// 2. Drop single characters inside free-text elements.
		if kind == "lines" || kind == "ops" {
			rs := []rune(input)
			for i, c := range rs {
				if string(c) != sep && c != '\t' && c != ' ' {
					cands = append(cands, string(rs[:i])+string(rs[i+1:]))
				}
			}
		}
		// 3. Make each number simpler.
		for _, loc := range numberRe.FindAllStringIndex(input, -1) {
			v, err := strconv.ParseInt(input[loc[0]:loc[1]], 10, 64)
			if err != nil {
				continue
			}
			tok := input[loc[0]:loc[1]]
			for _, s := range simpler(v) {
				repl := strconv.FormatInt(s, 10)
				cands = append(cands, input[:loc[0]]+repl+input[loc[1]:])
				// Also change every copy of the number together, so that
				// inputs which break because of duplicates keep shrinking.
				cands = append(cands, numberRe.ReplaceAllStringFunc(input, func(m string) string {
					if m == tok {
						return repl
					}
					return m
				}))
			}
		}
		next, ok, err := accept(dedupe(cands, input))
		if err != nil {
			return input, err
		}
		if !ok {
			break
		}
		input = next
	}
	return input, nil
}

// simpler returns values strictly simpler than v: closer to zero, or the
// positive of a negative. Every chain of replacements therefore ends.
func simpler(v int64) []int64 {
	if v == 0 {
		return nil
	}
	mag := func(x int64) uint64 {
		if x < 0 {
			return uint64(-(x + 1)) + 1
		}
		return uint64(x)
	}
	var out []int64
	add := func(x int64) {
		if mag(x) < mag(v) || (mag(x) == mag(v) && x > v) {
			out = append(out, x)
		}
	}
	add(0)
	add(1)
	add(-1)
	add(2)
	if v != math.MinInt64 {
		add(-v)
	}
	add(v / 2)
	if v > 0 {
		add(v - 1)
	} else {
		add(v + 1)
	}
	return out
}

func dedupe(cands []string, exclude string) []string {
	seen := map[string]bool{exclude: true}
	var out []string
	for _, c := range cands {
		if !seen[c] {
			seen[c] = true
			out = append(out, c)
		}
	}
	return out
}

// ---- command ----

func cmdFuzz(args []string) error {
	var gen, fn, dir string
	var runs, batch int
	var seed int64
	cfg := &config{}
	fs := newFlags("fuzz", cfg)
	fs.StringVar(&gen, "gen", "", "input generator: ints, pair, ops, lines or text (default: guessed from the claim's input format)")
	fs.StringVar(&fn, "func", "check", "name of the check function in the claim realm")
	fs.StringVar(&dir, "dir", "", "fuzz a local claim directory instead of a deployed claim")
	fs.IntVar(&runs, "runs", 2000, "how many inputs to try")
	fs.IntVar(&batch, "batch", 250, "inputs per 'gno test' run")
	fs.Int64Var(&seed, "seed", 0, "random seed (default: from the clock; printed so a run can be repeated)")
	pos, err := parse(fs, args)
	if err != nil {
		return err
	}
	var id uint64
	switch {
	case len(pos) == 1:
		if id, err = parseID(pos[0]); err != nil {
			return err
		}
	case len(pos) == 0 && dir != "":
	default:
		return usageError("give a claim id, or --dir <claim directory>")
	}
	if runs <= 0 || batch <= 0 {
		return usageError("--runs and --batch must be positive")
	}
	c, err := dial(cfg)
	if err != nil {
		return err
	}

	title, pot := "local claim in "+dir, int64(0)
	if id > 0 {
		cl, err := c.claim(id)
		if err != nil {
			return err
		}
		title, pot = fmt.Sprintf("claim %d %q", id, cl.Title), cl.Pot
		if gen == "" {
			gen = guessGenerator(cl.InputFormat)
		}
	}
	if gen == "" {
		gen = "text"
	}
	generate, ok := generators[gen]
	if !ok {
		return usageError("unknown generator " + strconv.Quote(gen) + "; use ints, pair, ops, lines or text")
	}
	if seed == 0 {
		seed = time.Now().UnixNano() % 1_000_000_007
	}
	ws, err := prepareWorkspace(c, id, dir, fn)
	if err != nil {
		return err
	}
	fmt.Printf("Fuzzing %s on this machine\n", title)
	fmt.Println(dim(fmt.Sprintf("generator %s · seed %d · up to %s inputs · source in %s", gen, seed, commas(int64(runs)), ws.pkgDir)))

	rng := rand.New(rand.NewSource(seed))
	tried := map[string]bool{}
	total := 0
	for total < runs {
		var inputs []string
		for attempts := 0; len(inputs) < batch && total+len(inputs) < runs && attempts < batch*20; attempts++ {
			in := generate(rng)
			if !tried[in] {
				tried[in] = true
				inputs = append(inputs, in)
			}
		}
		if len(inputs) == 0 {
			break // the generator has nothing new to offer
		}
		results, err := ws.run(inputs)
		if err != nil {
			return err
		}
		for k, res := range results {
			if !res.Broken {
				continue
			}
			found := inputs[k]
			fmt.Printf("%s after %s inputs\n", red("BROKEN"), commas(int64(total+k+1)))
			small, err := minimise(found, gen, func(cands []string) ([]bool, error) {
				rs, err := ws.run(cands)
				if err != nil {
					return nil, err
				}
				out := make([]bool, len(rs))
				for i := range rs {
					out[i] = rs[i].Broken
				}
				return out, nil
			})
			if err != nil {
				return err
			}
			final, err := ws.run([]string{small})
			if err != nil {
				return err
			}
			fmt.Printf("  found      %s\n", strconv.Quote(found))
			fmt.Printf("  minimised  %s\n", bold(strconv.Quote(small)))
			fmt.Printf("  reason     %s\n", final[0].Reason)
			if id == 0 {
				fmt.Printf("\nReproduce:\n  gage fuzz --dir %s --runs 1 --seed %d   # or call %s(%s) in a test\n", shellQuote(dir), seed, fn, strconv.Quote(small))
				return errBroken
			}
			if on, err := c.try(id, small); err == nil && on.Broken {
				fmt.Println("  on chain   " + red("confirmed by a free query: the deployed claim fails on it too"))
			} else if err == nil {
				fmt.Println("  on chain   " + amber("the deployed claim holds for it; your local copy may be out of date"))
			}
			fmt.Printf("\nReproduce:\n  gage try %d -- %s\n", id, shellQuote(small))
			if pot > 0 {
				fmt.Printf("Claim the pot (%s GNOT):\n  gage commit %d -- %s\n", formatGnot(pot), id, shellQuote(small))
			}
			return errBroken
		}
		total += len(inputs)
		fmt.Println(dim(fmt.Sprintf("  %s inputs, none broke it", commas(int64(total)))))
	}
	fmt.Printf("%s  No counterexample in %s inputs. That is evidence, not proof.\n", green("holds"), commas(int64(total)))
	return nil
}
