package main

import (
	"embed"
	"flag"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"text/template"
)

//go:embed templates/*.tmpl
var templateFS embed.FS

// scaffold describes a claim realm to generate.
type scaffold struct {
	Name, Module, IfacePath, RegistryPath string
	Target, TargetName, Author            string
	Title, Property, WhatBreaks           string
	InputFormat, Imports, Samples         string
}

// templateText holds the words each template starts with. They are meant to
// be edited: they describe the claim to the people deciding whether to
// trust it or try to break it.
var templateText = map[string]scaffold{
	"sort": {
		Title:       "%s.Sort returns a sorted permutation",
		Property:    "For every list of int64 values, Sort returns a list in ascending order that contains exactly the same values, each the same number of times, as the input.",
		WhatBreaks:  "Any list for which the output is out of order, has a different length, or has a different count of some value.",
		InputFormat: "Comma-separated integers, for example 3,1,2. Up to 64 values.",
		Samples:     `"", "1", "3,1,2", "2,2,1"`,
	},
	"roundtrip": {
		Title:       "%s: Parse(Format(x)) == x",
		Property:    "For every string x, parsing the output of Format(x) succeeds and gives back exactly x.",
		WhatBreaks:  "A string that does not survive the round trip: Parse fails on Format's own output, or returns something different.",
		InputFormat: "Any text.",
		Samples:     `"", "hello", "a=b;c"`,
	},
	"invariant": {
		Title:       "%s.Add never overflows silently",
		Property:    "For every pair of int64 values a and b, Add(a, b) either returns an error or returns exactly a+b. It never returns a wrapped result and never refuses a sum that fits.",
		WhatBreaks:  "Two numbers for which Add returns a wrong value without an error, or an error although the true sum fits in an int64.",
		InputFormat: "Two integers separated by a comma, for example 9223372036854775807,1",
		Samples:     `"1,2", "0,0", "9223372036854775807,1"`,
	},
	"blank": {
		Title:       "TODO: one line that names the property",
		Property:    "TODO: state the property precisely, in plain English, for every input.",
		WhatBreaks:  "TODO: describe what a counterexample looks like.",
		InputFormat: "TODO: say how inputs are encoded.",
		Samples:     `"", "example"`,
	},
}

var (
	identRe  = regexp.MustCompile(`^[a-z][a-z0-9_]*$`)
	nsRe     = regexp.MustCompile(`^[a-z0-9_]+$`)
	addrRe   = regexp.MustCompile(`^g1[0-9a-z]{38}$`)
	targetRe = regexp.MustCompile(`^[a-z0-9.-]+(/[a-z0-9_]+)+$`)
)

func cmdNew(args []string) error {
	var tmpl, ns, target, author, regNS, out string
	fs := flag.NewFlagSet("gage new", flag.ContinueOnError)
	fs.StringVar(&tmpl, "template", "blank", "sort, roundtrip, invariant or blank")
	fs.StringVar(&ns, "namespace", "", "your namespace: the claim is deployed to gno.land/r/<namespace>/<name>")
	fs.StringVar(&target, "target", "", "import path of the code under test, for example gno.land/p/you/mysort")
	fs.StringVar(&author, "author", "", "the address that will stake behind the claim (g1…)")
	fs.StringVar(&regNS, "registry-ns", "gage", "namespace the Gage registry is deployed under")
	fs.StringVar(&out, "out", "", "directory to create (default: ./<name>)")
	pos, err := parse(fs, args)
	if err != nil {
		return err
	}
	if len(pos) != 1 {
		return usageError("give the claim's name, for example: gage new mysortclaim")
	}
	s, err := newScaffold(pos[0], tmpl, ns, target, author, regNS)
	if err != nil {
		return err
	}
	if out == "" {
		out = s.Name
	}
	files, err := s.render(tmpl)
	if err != nil {
		return err
	}
	if _, err := os.Stat(out); err == nil {
		return fmt.Errorf("%s already exists; choose another name or --out", out)
	}
	if err := os.MkdirAll(out, 0o755); err != nil {
		return err
	}
	for name, body := range files {
		if err := os.WriteFile(filepath.Join(out, name), []byte(body), 0o644); err != nil {
			return err
		}
	}
	fmt.Printf("%s %s (%s template)\n", green("Created"), out, tmpl)
	fmt.Printf("  %s\n  %s\n  %s\n", "gnomod.toml", s.Name+".gno", s.Name+"_test.gno")
	fmt.Println("\nNext:")
	fmt.Printf("  1. Edit %s: the check function and the four Meta sentences.\n", filepath.Join(out, s.Name+".gno"))
	fmt.Printf("  2. Test it:    gno test ./%s   (inside a Gno workspace that has the Gage packages)\n", out)
	fmt.Printf("  3. Fuzz it:    gage fuzz --dir %s\n", out)
	fmt.Printf("  4. Deploy it:  gnokey maketx addpkg -pkgpath %s -pkgdir %s ...\n", s.Module, out)
	fmt.Println("  5. Stake:      gage stake <id> --amount 5gnot --blocks 100000")
	return nil
}

func newScaffold(name, tmpl, ns, target, author, regNS string) (*scaffold, error) {
	text, ok := templateText[tmpl]
	switch {
	case !ok:
		return nil, usageError("unknown template " + tmpl + "; use sort, roundtrip, invariant or blank")
	case !identRe.MatchString(name):
		return nil, usageError("name must be a lowercase identifier such as mysortclaim")
	case !nsRe.MatchString(ns):
		return nil, usageError("--namespace is required (lowercase letters, digits, underscore)")
	case !nsRe.MatchString(regNS):
		return nil, usageError("--registry-ns is invalid")
	case !addrRe.MatchString(author):
		return nil, usageError("--author must be a g1… address")
	case !targetRe.MatchString(target):
		return nil, usageError("--target must be an import path such as gno.land/p/you/mysort")
	}
	s := text
	s.Name = name
	s.Module = "gno.land/r/" + ns + "/" + name
	s.IfacePath = "gno.land/p/" + regNS + "/gage"
	s.RegistryPath = "gno.land/r/" + regNS + "/gage"
	s.Target = target
	s.TargetName = path.Base(target)
	s.Author = author
	if strings.Contains(s.Title, "%s") {
		s.Title = fmt.Sprintf(s.Title, s.TargetName)
	}
	s.Imports = "\t\"errors\"\n"
	if tmpl != "blank" {
		s.Imports += "\n\t\"" + target + "\"\n"
	}
	s.Imports = strings.TrimRight(s.Imports, "\n") + "\n"
	return &s, nil
}

// render returns the files of the claim realm by name.
func (s *scaffold) render(tmpl string) (map[string]string, error) {
	t, err := template.ParseFS(templateFS, "templates/*.tmpl")
	if err != nil {
		return nil, err
	}
	var src, test strings.Builder
	for _, name := range []string{"head.tmpl", tmpl + ".tmpl"} {
		if err := t.ExecuteTemplate(&src, name, s); err != nil {
			return nil, err
		}
	}
	if err := t.ExecuteTemplate(&test, "test.tmpl", s); err != nil {
		return nil, err
	}
	return map[string]string{
		"gnomod.toml":        fmt.Sprintf("module = %q\ngno = \"0.9\"\n", s.Module),
		s.Name + ".gno":      src.String(),
		s.Name + "_test.gno": test.String(),
	}, nil
}
