// The commit hash, identical to gno.land/p/gage/gage.CommitHash and to the
// CLI's implementation. The shared test vector lives in commit.test.ts.

const enc = new TextEncoder();

/** Byte length, because Gno's len() counts bytes, not UTF-16 units. */
const blen = (s: string) => enc.encode(s).length;

export function commitPreimage(input: string, salt: string, challenger: string, claimId: number) {
  return (
    "gage/v1|" +
    `${blen(input)}:${input}|` +
    `${blen(salt)}:${salt}|` +
    `${blen(challenger)}:${challenger}|` +
    String(claimId)
  );
}

export async function commitHash(
  input: string,
  salt: string,
  challenger: string,
  claimId: number,
): Promise<string> {
  const pre = enc.encode(commitPreimage(input, salt, challenger, claimId));
  const digest = await crypto.subtle.digest("SHA-256", pre);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A fresh 32-hex-character salt from the platform's secure random source. */
export function newSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
