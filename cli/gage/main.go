// Command gage is the command-line client for the Gage claim registry.
package main

import (
	"errors"
	"flag"
	"fmt"
	"os"
)

// Exit codes.
const (
	exitOK     = 0
	exitError  = 1 // something went wrong
	exitUsage  = 2 // bad arguments
	exitBroken = 3 // try/reveal/fuzz: the claim is broken by the input
)

// errBroken makes a command exit with exitBroken after printing its output.
var errBroken = errors.New("broken")

// config holds the global flags, shared by every command.
type config struct {
	remote    string
	chainID   string
	registry  string
	key       string
	home      string
	gasWanted int64
	gasFee    string
}

func env(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}

// network is a named set of connection settings.
type network struct{ remote, chainID, registry string }

// deployedRegistry is the registry this project deployed on public networks.
const deployedRegistry = "gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage"

var networks = map[string]network{
	"local":   {"http://127.0.0.1:26657", "dev", "gno.land/r/gage/gage"},
	"onyx":    {"https://rpc.onyx.testnets.gno.land:443", "onyx-1", deployedRegistry},
	"mainnet": {"https://rpc.gno.land:443", "gnoland-1", deployedRegistry},
}

// useNetwork points cfg at a named network.
func useNetwork(cfg *config, name string) error {
	n, ok := networks[name]
	if !ok {
		return fmt.Errorf("unknown network %q (use local, onyx or mainnet)", name)
	}
	cfg.remote, cfg.chainID, cfg.registry = n.remote, n.chainID, n.registry
	return nil
}

// netArg returns the flag that selects cfg's network again, with a leading
// space, for the commands the CLI suggests next. It is empty on a local or
// custom network.
func (cfg config) netArg() string {
	for _, name := range []string{"onyx", "mainnet"} {
		if n := networks[name]; n.remote == cfg.remote && n.chainID == cfg.chainID && n.registry == cfg.registry {
			return " --network " + name
		}
	}
	return ""
}

// newFlags returns a FlagSet for a command with the global flags attached.
// Settings are taken, weakest first, from: the local defaults, GAGE_NETWORK,
// the per-setting environment variables, then flags in the order given.
func newFlags(name string, cfg *config) *flag.FlagSet {
	fs := flag.NewFlagSet("gage "+name, flag.ContinueOnError)
	base := networks["local"]
	if n, ok := networks[os.Getenv("GAGE_NETWORK")]; ok {
		base = n
	}
	fs.Func("network", "local, onyx or mainnet: sets --remote, --chain-id and --registry together", func(v string) error {
		return useNetwork(cfg, v)
	})
	fs.StringVar(&cfg.remote, "remote", env("GAGE_REMOTE", base.remote), "RPC endpoint of the chain")
	fs.StringVar(&cfg.chainID, "chain-id", env("GAGE_CHAIN_ID", base.chainID), "chain id")
	fs.StringVar(&cfg.registry, "registry", env("GAGE_REGISTRY", base.registry), "package path of the Gage registry realm")
	fs.StringVar(&cfg.key, "key", env("GAGE_KEY", ""), "gnokey key name or address to sign with")
	fs.StringVar(&cfg.home, "home", env("GAGE_KEY_HOME", ""), "gnokey home directory (default: gnokey's own)")
	fs.Int64Var(&cfg.gasWanted, "gas-wanted", 30_000_000, "gas limit for transactions")
	fs.StringVar(&cfg.gasFee, "gas-fee", "100000ugnot", "fee for transactions")
	return fs
}

// parse parses flags that may come before or after positional arguments.
// Everything after "--" is positional, so inputs that start with "-" work:
//
//	gage try 3 -- -1,5
func parse(fs *flag.FlagSet, args []string) ([]string, error) {
	var tail []string
	for i, a := range args {
		if a == "--" {
			tail = args[i+1:]
			args = args[:i]
			break
		}
	}
	var pos []string
	for {
		if err := fs.Parse(args); err != nil {
			return nil, err
		}
		if fs.NArg() == 0 {
			break
		}
		pos = append(pos, fs.Arg(0))
		args = fs.Args()[1:]
	}
	return append(pos, tail...), nil
}

type command struct {
	name, args, short string
	run               func(args []string) error
}

var commands []command

func init() {
	commands = []command{
		{"status", "<id>", "show one claim", cmdStatus},
		{"list", "[--state open|expiring|broken|held|pending]", "list claims", cmdList},
		{"try", "<id> <input>", "run a claim on an input for free", cmdTry},
		{"fuzz", "<id>", "search for an input that breaks a claim", cmdFuzz},
		{"commit", "<id> <input>", "commit to an input you intend to reveal", cmdCommit},
		{"reveal", "<id>", "reveal a committed input and collect the pot if it breaks", cmdReveal},
		{"receipts", "", "list your local break receipts", cmdReceipts},
		{"new", "<name>", "scaffold a claim realm", cmdNew},
		{"stake", "<id> --amount 5gnot --blocks N", "open your claim by staking behind it", cmdStake},
		{"topup", "<id> --amount 5gnot", "add to the pot of an open claim", cmdTopUp},
		{"extend", "<id> --expiry H", "move your claim's expiry later", cmdExtend},
		{"settle", "<id>", "close an expired, unbroken claim and return the stakes", cmdSettle},
	}
}

func usage() {
	fmt.Fprintln(os.Stderr, "gage: stake on your code; the chain pays whoever breaks it.")
	fmt.Fprintln(os.Stderr, "\nUsage: gage <command> [flags] [arguments]")
	fmt.Fprintln(os.Stderr, "\nCommands:")
	for _, c := range commands {
		fmt.Fprintf(os.Stderr, "  %-9s %s\n", c.name, c.short)
	}
	fmt.Fprintln(os.Stderr, "\nRun 'gage <command> -h' for the flags of a command.")
	fmt.Fprintln(os.Stderr, "Signing uses --key (a gnokey key; password from GAGE_PASSWORD or a prompt)")
	fmt.Fprintln(os.Stderr, "or the GAGE_MNEMONIC environment variable.")
}

func main() {
	if len(os.Args) < 2 || os.Args[1] == "-h" || os.Args[1] == "--help" || os.Args[1] == "help" {
		usage()
		os.Exit(exitUsage)
	}
	for _, c := range commands {
		if c.name != os.Args[1] {
			continue
		}
		err := c.run(os.Args[2:])
		var ue usageError
		switch {
		case err == nil:
			os.Exit(exitOK)
		case errors.Is(err, errBroken):
			os.Exit(exitBroken)
		case errors.Is(err, flag.ErrHelp):
			os.Exit(exitUsage)
		case errors.As(err, &ue):
			fmt.Fprintf(os.Stderr, "gage %s: %s\nusage: gage %s %s\n", c.name, ue, c.name, c.args)
			os.Exit(exitUsage)
		default:
			fmt.Fprintf(os.Stderr, "gage %s: %s\n", c.name, err)
			os.Exit(exitError)
		}
	}
	fmt.Fprintf(os.Stderr, "gage: unknown command %q\n\n", os.Args[1])
	usage()
	os.Exit(exitUsage)
}

type usageError string

func (e usageError) Error() string { return string(e) }
