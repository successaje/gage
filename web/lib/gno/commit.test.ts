import { describe, expect, it } from "vitest";
import { commitHash, commitPreimage, newSalt } from "./commit";

describe("commitHash", () => {
  it("matches the vector shared with the Gno package and the CLI", async () => {
    expect(
      await commitHash("3,1,2", "0123456789abcdef", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", 7),
    ).toBe("347159528c663a963c40cdcc423928669835f6718b8db50b37c7fb27a014034c");
  });
  it("counts bytes, not UTF-16 units, in length prefixes", () => {
    expect(commitPreimage("é", "s", "a", 1)).toBe("gage/v1|2:é|1:s|1:a|1");
  });
  it("binds challenger, claim and salt", async () => {
    const h = await commitHash("x", "salt-salt-salt-16", "g1a", 1);
    expect(await commitHash("x", "salt-salt-salt-16", "g1b", 1)).not.toBe(h);
    expect(await commitHash("x", "salt-salt-salt-16", "g1a", 2)).not.toBe(h);
    expect(await commitHash("x", "salt-salt-salt-17", "g1a", 1)).not.toBe(h);
  });
  it("makes 32-hex salts that differ", () => {
    const a = newSalt();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(newSalt()).not.toBe(a);
  });
});
