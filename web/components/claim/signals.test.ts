import { describe, expect, it } from "vitest";
import { sourceSignals } from "./signals";

const reg = "gno.land/r/gage/gage";
const clean = `package c
import (
	pg "gno.land/p/gage/gage"
	"gno.land/r/gage/gage"
)
func init(cur realm) { id = gage.Register(cross(cur), pg.NewClaim(check, pg.Meta{}), Author) }
func check(in string) error { return nil }`;

describe("sourceSignals", () => {
  it("says nothing alarming about a pure claim", () => {
    const s = sourceSignals([{ name: "c.gno", body: clean }], reg, false);
    expect(s).toHaveLength(1);
    expect(s[0]!.level).toBe("info");
  });
  it("flags state-changing functions, chain state, other realms and the panic opt-out", () => {
    const body =
      clean + `\nimport "chain/runtime"\nimport "gno.land/r/demo/foo20"\nfunc Arm(cur realm) {}`;
    const s = sourceSignals([{ name: "c.gno", body }], reg, true);
    expect(s.map((x) => x.level)).toEqual(["warn", "warn", "warn", "warn"]);
    expect(s[2]!.text).toContain("Arm");
    expect(s[3]!.text).toContain("gno.land/r/demo/foo20");
  });
  it("does not treat init as a state-changing function", () => {
    const s = sourceSignals([{ name: "c.gno", body: clean }], reg, false);
    expect(s.some((x) => x.text.includes("init"))).toBe(false);
  });
});
