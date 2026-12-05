// Claim templates for the throw-down wizard. A claim realm has two files:
//
//   claim.gno  generated: registration, author, the words describing the claim
//   check.gno  written by the author: the check function, which IS the claim
//
// Keeping them apart means the author only edits the part that matters and
// cannot break the registration by accident.

export interface ClaimDraft {
  template: TemplateId;
  name: string; // package name, e.g. "sortclaim"
  namespace: string; // e.g. the author's address
  target: string; // import path of the code under test
  title: string;
  property: string;
  whatBreaks: string;
  inputFormat: string;
  check: string; // contents of check.gno
}

export type TemplateId = "sort" | "roundtrip" | "invariant" | "blank";

export interface Template {
  id: TemplateId;
  name: string;
  blurb: string;
  title: string;
  property: string;
  whatBreaks: string;
  inputFormat: string;
  check(pkg: string, target: string, gagePkg: string): string;
}

const alias = (target: string) =>
  target
    .split("/")
    .pop()!
    .replace(/[^a-zA-Z0-9_]/g, "_") || "target";

export const TEMPLATES: Template[] = [
  {
    id: "sort",
    name: "Sorted permutation",
    blurb: "A function returns its input in order, with nothing added or lost.",
    title: "Sort returns a sorted permutation",
    property:
      "For every list of int64 values, Sort returns a list in ascending order that contains exactly the same values, each the same number of times, as the input.",
    whatBreaks:
      "Any list for which the output is out of order, has a different length, or has a different count of some value.",
    inputFormat: "Comma-separated integers, for example 3,1,2. Up to 64 values.",
    check: (pkg, target, gagePkg) => `package ${pkg}

import (
	"errors"

	"${target}"
	pg "${gagePkg}"
)

// check is the claim. It returns nil when the property holds for input,
// or an error that says how it was violated.
func check(input string) error {
	xs, err := pg.Ints(input)
	if err != nil || len(xs) > 64 {
		return nil // not a valid input, so not a counterexample
	}
	out := ${alias(target)}.Sort(xs)
	if len(out) != len(xs) {
		return errors.New("output has a different length than the input")
	}
	for i := 1; i < len(out); i++ {
		if out[i-1] > out[i] {
			return errors.New("output is not in ascending order")
		}
	}
	count := map[int64]int{}
	for _, x := range xs {
		count[x]++
	}
	for _, x := range out {
		count[x]--
	}
	for _, c := range count {
		if c != 0 {
			return errors.New("output is not a permutation of the input")
		}
	}
	return nil
}
`,
  },
  {
    id: "roundtrip",
    name: "Round trip",
    blurb: "Decoding what you encoded gives back what you started with.",
    title: "Parse(Format(x)) == x",
    property: "For every value x, formatting x and parsing the result gives back exactly x.",
    whatBreaks:
      "A value that does not survive the round trip: Parse fails on Format's own output, or returns something different.",
    inputFormat: "Any text. It is used as the value x.",
    check: (pkg, target, gagePkg) => `package ${pkg}

import (
	"errors"

	"${target}"
	pg "${gagePkg}"
)

var _ = pg.MaxInput // remove if you do not use the gage helpers

// check is the claim. It returns nil when the property holds for input,
// or an error that says how it was violated.
func check(input string) error {
	encoded := ${alias(target)}.Format(input)
	decoded, err := ${alias(target)}.Parse(encoded)
	if err != nil {
		return errors.New("Parse rejected Format's output: " + err.Error())
	}
	if decoded != input {
		return errors.New("round trip changed the value")
	}
	return nil
}
`,
  },
  {
    id: "invariant",
    name: "Invariant over operations",
    blurb: "After any sequence of operations, some total never changes.",
    title: "Operations never break the invariant",
    property:
      "Starting from an empty state and applying any sequence of operations, the invariant holds after every step.",
    whatBreaks: "A sequence of operations after which the invariant no longer holds.",
    inputFormat: "Operations separated by ';', each 'name arg arg'. Up to 64 operations.",
    check: (pkg, target, gagePkg) => `package ${pkg}

import (
	"errors"
	"strings"

	"${target}"
	pg "${gagePkg}"
)

// check is the claim. It returns nil when the property holds for input,
// or an error that says how it was violated.
func check(input string) error {
	ops := strings.Split(input, ";")
	if len(ops) > 64 {
		return nil // not a valid input, so not a counterexample
	}
	state := ${alias(target)}.New()
	for _, op := range ops {
		f := strings.Fields(op)
		if len(f) != 3 {
			return nil
		}
		n, err := pg.Int(f[2])
		if err != nil {
			return nil
		}
		// Apply the operation. A refused operation is fine: the invariant
		// below is what the claim is about.
		switch f[0] {
		case "mint":
			state.Mint(f[1], n)
		default:
			return nil
		}
		if state.Sum() != state.TotalSupply() {
			return errors.New("balances do not add up to the total supply")
		}
	}
	return nil
}
`,
  },
  {
    id: "blank",
    name: "Blank",
    blurb: "Start from an empty check function.",
    title: "",
    property: "",
    whatBreaks: "",
    inputFormat: "",
    check: (pkg, target, gagePkg) => `package ${pkg}

import (
	"errors"

	"${target}"
	pg "${gagePkg}"
)

var (
	_ = errors.New
	_ = pg.MaxInput
	_ = ${alias(target)}.${"TODO"} // use the package you are testing
)

// check is the claim. It returns nil when the property holds for input,
// or an error that says how it was violated.
//
// An input you cannot decode is not a counterexample: return nil for it.
func check(input string) error {
	return nil
}
`,
  },
];

/** "gno.land/r/ns/gage" -> "gno.land/p/ns/gage": where the helper package lives. */
export function gagePackage(registry: string): string {
  return registry.replace("/r/", "/p/");
}

export function claimPath(d: Pick<ClaimDraft, "namespace" | "name">, domain = "gno.land"): string {
  return `${domain}/r/${d.namespace}/${d.name}`;
}

/** A Go string literal. */
function q(s: string): string {
  // JSON string syntax is valid Go string syntax for everything JSON.stringify emits.
  return JSON.stringify(s);
}

/** The generated claim.gno. */
export function claimFile(d: ClaimDraft, registry: string, author: string): string {
  return `// Package ${d.name} is a Gage claim. The check function in check.gno is the
// claim; this file registers it and says who stands behind it.
package ${d.name}

import (
	pg "${gagePackage(registry)}"
	"${registry}"
)

// Author is the address that stakes behind this claim. Only this address
// can open the claim in the registry.
const Author = address(${q(author)})

var id uint64

func init(cur realm) {
	id = gage.Register(cross(cur), pg.NewClaim(check, pg.Meta{
		Title:       ${q(d.title)},
		Property:    ${q(d.property)},
		WhatBreaks:  ${q(d.whatBreaks)},
		Target:      ${q(d.target)},
		InputFormat: ${q(d.inputFormat)},
	}), Author)
}

// ClaimID returns this claim's id in the registry.
func ClaimID() uint64 { return id }

func Render(_ string) string {
	return "# Gage claim\\n\\nThis realm is a Gage claim. Its check function is the whole claim: read the source.\\n"
}
`;
}

export function gnomod(path: string): string {
  return `module = "${path}"\ngno = "0.9"\n`;
}

export function packageFiles(d: ClaimDraft, registry: string, author: string) {
  return [
    { name: "check.gno", body: d.check },
    { name: "claim.gno", body: claimFile(d, registry, author) },
    { name: "gnomod.toml", body: gnomod(claimPath(d)) },
  ];
}

export const LIMITS = { title: 80, property: 600, whatBreaks: 600, target: 200, inputFormat: 200 };

/** Problems that would make the deployment fail or the claim misleading. */
export function validateDraft(d: ClaimDraft): Partial<Record<keyof ClaimDraft, string>> {
  const e: Partial<Record<keyof ClaimDraft, string>> = {};
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  if (!/^[a-z][a-z0-9_]{2,31}$/.test(d.name))
    e.name = "Use 3 to 32 lowercase letters, digits or underscores, starting with a letter.";
  if (!/^[a-z0-9_]{1,64}$/.test(d.namespace))
    e.namespace = "Use your address, or a namespace you own.";
  if (!/^[a-z0-9.]+\/[pr]\/[a-z0-9_/]+$/.test(d.target))
    e.target = "Enter a package path such as gno.land/p/nt/avl/v0.";
  if (!d.title.trim()) e.title = "Give the claim a short title.";
  else if (bytes(d.title) > LIMITS.title) e.title = `Keep the title under ${LIMITS.title} bytes.`;
  if (!d.property.trim()) e.property = "State the property in plain English.";
  else if (bytes(d.property) > LIMITS.property)
    e.property = `Keep this under ${LIMITS.property} bytes.`;
  if (!d.whatBreaks.trim())
    e.whatBreaks = "Say what a counterexample would look like. Breakers read this first.";
  else if (bytes(d.whatBreaks) > LIMITS.whatBreaks)
    e.whatBreaks = `Keep this under ${LIMITS.whatBreaks} bytes.`;
  if (bytes(d.inputFormat) > LIMITS.inputFormat)
    e.inputFormat = `Keep this under ${LIMITS.inputFormat} bytes.`;
  if (!new RegExp(`^\\s*(//[^\\n]*\\n\\s*)*package\\s+${d.name}\\b`).test(d.check))
    e.check = `check.gno must start with "package ${d.name}".`;
  else if (!/func\s+check\s*\(\s*\w+\s+string\s*\)\s*(\(\s*\w*\s*error\s*\)|error)/.test(d.check))
    e.check = "check.gno must define: func check(input string) error";
  return e;
}

/** Standing earned by holding `ugnot` for `blocks`, as the registry computes it. */
export function standingFor(ugnot: number, blocks: number): number {
  const u = BigInt(Math.max(0, Math.trunc(ugnot)));
  const b = BigInt(Math.max(0, Math.trunc(blocks)));
  const m = 1_000_000n;
  return Number((u / m) * b + ((u % m) * b) / m);
}
