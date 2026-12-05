import { describe, expect, it } from "vitest";
import {
  formatBlocks,
  formatDuration,
  formatGnot,
  formatUgnot,
  isAddress,
  parseGnot,
  shortAddress,
  timeAgo,
} from "./index";

describe("formatGnot", () => {
  it("formats with sensible precision", () => {
    expect(formatGnot(0)).toBe("0");
    expect(formatGnot(1_000_000)).toBe("1");
    expect(formatGnot(1_500_000)).toBe("1.5");
    expect(formatGnot(1_234_567_890_000)).toBe("1,234,567.89");
    expect(formatGnot(25_000_000)).toBe("25");
  });
  it("never shows a non-zero amount as zero, and never uses exponents", () => {
    expect(formatGnot(1)).toBe("0.000001");
    expect(formatGnot(1_000_000_000_000_000n)).toBe("1,000,000,000");
  });
  it("shows exact ugnot", () => expect(formatUgnot(25_000_000)).toBe("25,000,000 ugnot"));
});

describe("parseGnot", () => {
  it("parses and rejects", () => {
    expect(parseGnot("5")).toBe(5_000_000);
    expect(parseGnot("1,000.5")).toBe(1_000_500_000);
    expect(parseGnot("0.000001")).toBe(1);
    expect(parseGnot("0.0000001")).toBeNull();
    expect(parseGnot("-1")).toBeNull();
    expect(parseGnot("1e3")).toBeNull();
    expect(parseGnot("")).toBeNull();
  });
});

describe("time and blocks", () => {
  it("formats durations with two units", () => {
    expect(formatDuration(42)).toBe("42s");
    expect(formatDuration(7800)).toBe("2h 10m");
    expect(formatDuration(90061)).toBe("1d 1h");
    expect(formatDuration(3600)).toBe("1h");
  });
  it("always shows time and blocks together", () => {
    expect(formatBlocks(1560, 5)).toBe("~2h 10m · 1,560 blocks");
    expect(formatBlocks(1, 5)).toBe("~5s · 1 block");
  });
  it("describes the past", () => {
    expect(timeAgo(1000, 1010_000)).toBe("just now");
    expect(timeAgo(0, 7200_000)).toBe("2 h ago");
  });
});

describe("addresses", () => {
  it("shortens and validates", () => {
    const a = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
    expect(shortAddress(a)).toBe("g1jg8m…sqf5");
    expect(isAddress(a)).toBe(true);
    expect(isAddress("g1short")).toBe(false);
  });
});
