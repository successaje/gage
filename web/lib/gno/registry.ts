// Typed access to the Gage registry realm's read-only getters.

import type { Network } from "./networks";
import { goString, qeval, qfile, qfiles, qrender } from "./rpc";

export type ClaimState = "pending" | "open" | "expiring" | "broken" | "held";

export interface ClaimSummary {
  id: number;
  path: string;
  author: string;
  title: string;
  target: string;
  state: ClaimState;
  /** ugnot currently at stake. */
  pot: number;
  createdHeight: number;
  openedHeight: number;
  openedTime: number;
  expiry: number;
  backers: number;
  commits: number;
  failedTries: number;
  panicsPass: boolean;
  /** ugnot paid to the breaker, when broken. */
  payout: number;
  brokenBy: string;
  brokenHeight: number;
  heldHeight: number;
  /** Standing earned (held) or projected (open), in GNOT·blocks. */
  standing: number;
  /** Chain height at which this record was read. */
  height: number;
}

export interface Claim extends ClaimSummary {
  property: string;
  whatBreaks: string;
  inputFormat: string;
  backerList: { address: string; amount: number }[];
  settleableAt: number;
  brokenInput: string;
  brokenReason: string;
  brokenPanic: boolean;
}

export interface CommitRecord {
  claim: number;
  index: number;
  challenger: string;
  hash: string;
  height: number;
  revealFrom: number;
  revealUntil: number;
  revealHeight: number;
  status: "pending" | "expired" | "held" | "broke";
}

export interface Activity {
  seq: number;
  height: number;
  time: number;
  kind:
    | "register"
    | "stake"
    | "topup"
    | "extend"
    | "commit"
    | "attempt"
    | "break"
    | "held"
    | "withdraw";
  claim: number;
  title: string;
  actor: string;
  amount: number;
  note: string;
}

export interface Stats {
  height: number;
  claims: number;
  pending: number;
  open: number;
  broken: number;
  held: number;
  locked: number;
  paidOut: number;
  returned: number;
  events: number;
}

export interface Params {
  denom: string;
  minStake: number;
  minDuration: number;
  maxDuration: number;
  revealDelay: number;
  revealWindow: number;
  expiringWindow: number;
  maxBackers: number;
  maxLiveCommits: number;
  maxInput: number;
  minSaltLen: number;
}

export interface Profile {
  address: string;
  height: number;
  standing: number;
  held: number;
  broken: number;
  claims: ClaimSummary[];
  earned: number;
  breaks: { claim: number; title: string; height: number; amount: number }[];
  backed: { claim: number; title: string; state: ClaimState; amount: number; own: boolean }[];
}

export interface TryResult {
  broken: boolean;
  panicked: boolean;
  reason: string;
}

export interface TopAuthor {
  address: string;
  standing: number;
  claims: number;
  held: number;
  broken: number;
}

export interface TopBreaker {
  address: string;
  earned: number;
  breaks: number;
}

export class NotDeployedError extends Error {
  constructor(net: Network) {
    super(`Gage is not deployed on ${net.name} yet.`);
    this.name = "NotDeployedError";
  }
}

async function json<T>(net: Network, expr: string, signal?: AbortSignal): Promise<T> {
  if (!net.registry) throw new NotDeployedError(net);
  const [out] = await qeval(net, net.registry, expr, signal);
  return JSON.parse(out ?? "null") as T;
}

const addr = (a: string) => `address(${goString(a)})`;

export const registry = {
  stats: (n: Network, s?: AbortSignal) => json<Stats>(n, "Stats()", s),
  params: (n: Network, s?: AbortSignal) => json<Params>(n, "Params()", s),
  claim: (n: Network, id: number, s?: AbortSignal) => json<Claim>(n, `GetClaim(${id})`, s),

  /** Every claim in a state ("" = all but pending), newest first. */
  async claims(n: Network, state: string, s?: AbortSignal): Promise<ClaimSummary[]> {
    const all: ClaimSummary[] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await json<{ total: number; items: ClaimSummary[] }>(
        n,
        `ListClaims(${goString(state)},${offset},100)`,
        s,
      );
      all.push(...page.items);
      if (all.length >= page.total || page.items.length === 0) return all;
    }
  },

  commits: (n: Network, id: number, s?: AbortSignal) =>
    json<{ total: number; items: CommitRecord[] }>(n, `GetCommits(${id},0,100)`, s),
  pendingCommits: (n: Network, address: string, s?: AbortSignal) =>
    json<{ height: number; items: CommitRecord[] }>(n, `PendingCommits(${addr(address)})`, s),
  profile: (n: Network, address: string, s?: AbortSignal) =>
    json<Profile>(n, `GetProfile(${addr(address)})`, s),
  topAuthors: (n: Network, s?: AbortSignal) => json<TopAuthor[]>(n, "TopAuthors(100)", s),
  topBreakers: (n: Network, s?: AbortSignal) => json<TopBreaker[]>(n, "TopBreakers(100)", s),
  activity: (n: Network, offset: number, limit: number, s?: AbortSignal) =>
    json<{ total: number; items: Activity[] }>(n, `ListActivity(${offset},${limit})`, s),
  claimActivity: (n: Network, id: number, s?: AbortSignal) =>
    json<Activity[]>(n, `ClaimActivity(${id},100)`, s),

  /** Runs the claim on an input as a free read-only query. */
  try: (n: Network, id: number, input: string, s?: AbortSignal) =>
    json<TryResult>(n, `Try(${id},${goString(input)})`, s),

  async claimIdByPath(n: Network, path: string, s?: AbortSignal): Promise<number> {
    if (!n.registry) throw new NotDeployedError(n);
    const [out] = await qeval(n, n.registry, `ClaimIDByPath(${goString(path)})`, s);
    return Number(out ?? 0);
  },

  badgeSvg(n: Network, id: number, s?: AbortSignal): Promise<string> {
    if (!n.registry) throw new NotDeployedError(n);
    return qrender(n, n.registry, `badge/${id}`, s);
  },
};

export interface SourceFile {
  name: string;
  body: string;
}

/** Reads the .gno sources of a package from the chain (tests excluded). */
export async function packageSource(
  net: Network,
  pkgPath: string,
  signal?: AbortSignal,
): Promise<SourceFile[]> {
  const names = (await qfiles(net, pkgPath, signal)).filter(
    (f) => f.endsWith(".gno") && !f.endsWith("_test.gno") && !f.endsWith("_filetest.gno"),
  );
  return Promise.all(
    names.map(async (name) => ({ name, body: await qfile(net, pkgPath, name, signal) })),
  );
}
