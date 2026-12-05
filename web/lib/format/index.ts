// Formatting helpers for amounts, blocks, time and addresses.

const UGNOT = 1_000_000;

/** "1,234.5" from ugnot: at most `decimals` places, no trailing zeros, never scientific. */
export function formatGnot(ugnot: number | bigint, decimals = 2): string {
  const n = BigInt(ugnot);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const whole = abs / BigInt(UGNOT);
  const frac = (abs % BigInt(UGNOT)).toString().padStart(6, "0").slice(0, decimals);
  const trimmed = frac.replace(/0+$/, "");
  const w = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  // Amounts too small for the chosen precision are shown exactly, not as 0.
  if (whole === 0n && trimmed === "" && abs > 0n) {
    const exact = (abs % BigInt(UGNOT)).toString().padStart(6, "0").replace(/0+$/, "");
    return (neg ? "-" : "") + "0." + exact;
  }
  return (neg ? "-" : "") + w + (trimmed ? "." + trimmed : "");
}

/** Exact ugnot with thousands separators, for tooltips. */
export function formatUgnot(ugnot: number | bigint): string {
  return (
    BigInt(ugnot)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " ugnot"
  );
}

/** Parses a GNOT amount typed by a user into ugnot, or null if invalid. */
export function parseGnot(text: string): number | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,6})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const v = BigInt(w!) * BigInt(UGNOT) + BigInt(f.padEnd(6, "0"));
  return v > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(v);
}

export function formatInt(n: number): string {
  return Math.trunc(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "2h 10m" style duration from seconds; the two largest units only. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const units: [string, number][] = [
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
  ];
  const parts: string[] = [];
  let rest = s;
  for (const [label, size] of units) {
    const q = Math.floor(rest / size);
    if (q > 0 || parts.length > 0) {
      if (q > 0) parts.push(`${q}${label}`);
      rest -= q * size;
    }
    if (parts.length === 2) break;
  }
  return parts.join(" ");
}

/** "~2h 10m · 1,560 blocks" */
export function formatBlocks(blocks: number, blockSeconds: number): string {
  const b = Math.max(0, blocks);
  return `~${formatDuration(b * blockSeconds)} · ${formatInt(b)} ${b === 1 ? "block" : "blocks"}`;
}

export function shortAddress(address: string, head = 6, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function isAddress(s: string): boolean {
  return /^g1[02-9ac-hj-np-z]{38}$/.test(s);
}

/** "3 minutes ago" from a unix timestamp. */
export function timeAgo(unixSeconds: number, now = Date.now()): string {
  const d = Math.max(0, Math.round(now / 1000 - unixSeconds));
  if (d < 45) return "just now";
  if (d < 3600) return `${Math.round(d / 60)} min ago`;
  if (d < 86400) return `${Math.round(d / 3600)} h ago`;
  const days = Math.round(d / 86400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** Deterministic hue pair for an address avatar. */
export function addressHues(address: string): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < address.length; i++) {
    h ^= address.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = (h >>> 0) % 360;
  return [a, (a + 40 + ((h >>> 9) % 120)) % 360];
}
