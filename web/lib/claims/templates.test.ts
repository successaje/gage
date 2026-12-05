import { describe, expect, it } from "vitest";
import {
  claimFile,
  claimPath,
  gagePackage,
  packageFiles,
  standingFor,
  TEMPLATES,
  validateDraft,
  type ClaimDraft,
} from "./templates";

const reg = "gno.land/r/gage/gage";
const author = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
const draft = (over: Partial<ClaimDraft> = {}): ClaimDraft => {
  const t = TEMPLATES[0]!;
  return {
    template: "sort",
    name: "mysort",
    namespace: author,
    target: "gno.land/p/gage/examples/sorts",
    title: t.title,
    property: t.property,
    whatBreaks: t.whatBreaks,
    inputFormat: t.inputFormat,
    check: t.check("mysort", "gno.land/p/gage/examples/sorts", gagePackage(reg)),
    ...over,
  };
};

describe("claim templates", () => {
  it("derives the helper package and the claim path", () => {
    expect(gagePackage(reg)).toBe("gno.land/p/gage/gage");
    expect(claimPath(draft())).toBe(`gno.land/r/${author}/mysort`);
  });
  it("every template passes validation with its own defaults (blank needs words)", () => {
    for (const t of TEMPLATES) {
      const d = draft({
        template: t.id,
        title: t.title || "x",
        property: t.property || "x",
        whatBreaks: t.whatBreaks || "x",
        check: t.check("mysort", "gno.land/p/a/b", gagePackage(reg)),
      });
      expect(validateDraft(d)).toEqual({});
    }
  });
  it("escapes author text so it cannot break out of the Go string", () => {
    const src = claimFile(draft({ title: 'a"b\\c\n`d' }), reg, author);
    expect(src).toContain('Title:       "a\\"b\\\\c\\n`d",');
  });
  it("produces the three package files", () => {
    expect(packageFiles(draft(), reg, author).map((f) => f.name)).toEqual([
      "check.gno",
      "claim.gno",
      "gnomod.toml",
    ]);
  });
  it("rejects bad names, missing words and a missing check function", () => {
    const e = validateDraft(
      draft({ name: "My-Claim", whatBreaks: " ", check: "package mysort\n" }),
    );
    expect(e.name).toBeTruthy();
    expect(e.whatBreaks).toBeTruthy();
    expect(e.check).toBeTruthy();
  });
  it("computes Standing like the registry", () => {
    expect(standingFor(5_000_000, 100)).toBe(500);
    expect(standingFor(1_500_000, 3)).toBe(4);
    expect(standingFor(999_999, 1)).toBe(0);
    expect(standingFor(1_000_000_000_000_000, 20_000_000)).toBe(20_000_000_000_000_000);
  });
});
