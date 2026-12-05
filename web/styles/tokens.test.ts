import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reads the real stylesheet so the check cannot drift from the tokens.
const css = readFileSync(path.join(__dirname, "globals.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector + " {");
  const body = css.slice(start, css.indexOf("}", start));
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)) vars[m[1]!] = m[2]!;
  return vars;
}

const dark = block(":root");
const light = { ...dark, ...block('[data-theme="light"]') };

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// [foreground, background] pairs the UI actually uses for text.
const surfaces = ["bg", "surface-1", "surface-2"];
const inks = [
  "text",
  "text-muted",
  "ember-ink",
  "held-ink",
  "broken-ink",
  "expiring-ink",
  "gold-ink",
];
const fills = ["ember", "held", "broken", "expiring", "gold"];

describe.each([
  ["dark", dark],
  ["light", light],
])("%s theme contrast (WCAG AA, 4.5:1)", (_name, t) => {
  for (const ink of inks) {
    for (const s of surfaces) {
      it(`${ink} on ${s}`, () => {
        expect(contrast(t[ink]!, t[s]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  for (const f of fills) {
    it(`on-accent text on ${f} fill`, () => {
      expect(contrast(t["on-accent"]!, t[f]!)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("the strong border is distinguishable from the page", () => {
    expect(contrast(t["border-strong"]!, t["bg"]!)).toBeGreaterThanOrEqual(1.5);
  });
});
