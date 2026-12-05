import { describe, expect, it } from "vitest";
import { goString, parseQEval, unquoteGo } from "./rpc";

describe("parseQEval", () => {
  it("reads numbers and strings", () => {
    expect(parseQEval("(5 int)")).toEqual(["5"]);
    expect(parseQEval('("a\\"b" string)\n(true bool)')).toEqual(['a"b', "true"]);
  });
  it("reads JSON that contains parentheses and escapes", () => {
    const json = JSON.stringify({ title: 'x (y) "z" \\ é · \n' });
    const line = `(${JSON.stringify(json)} string)`;
    expect(JSON.parse(parseQEval(line)[0]!)).toEqual({ title: 'x (y) "z" \\ é · \n' });
  });
});

describe("unquoteGo", () => {
  it("handles Go-only escapes", () => {
    expect(unquoteGo('"\\x41\\u00e9\\U0001F600\\a\\101"')).toBe("Aé😀\u0007A");
  });
  it("joins \\x bytes into UTF-8", () => {
    expect(unquoteGo('"\\xc3\\xa9"')).toBe("é");
  });
});

describe("goString", () => {
  it("round-trips through unquoteGo", () => {
    for (const s of ["", "3,1,2", 'a"b\\c', "tab\tnl\n", "é·😀", "\u0001\u007f", "a\tb\nc\td"]) {
      expect(unquoteGo(goString(s))).toBe(s);
    }
  });
});
