// A minimal JSON-RPC client for the read-only queries the app needs.
// Writes go through a wallet (see wallet.ts), never through this file.

import type { Network } from "./networks";

export class RpcError extends Error {
  constructor(
    message: string,
    public readonly log = "",
  ) {
    super(message);
    this.name = "RpcError";
  }
}

function b64encode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decode(s: string): string {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function call<T>(net: Network, method: string, params: unknown, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch(net.rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new RpcError(`Cannot reach ${net.name} at ${net.rpc}.`);
  }
  if (!res.ok) throw new RpcError(`${net.name} answered with HTTP ${res.status}.`);
  const body = (await res.json()) as { result?: T; error?: { message: string; data?: string } };
  if (body.error) throw new RpcError(body.error.message, body.error.data ?? "");
  return body.result as T;
}

interface AbciQueryResult {
  response: {
    ResponseBase: { Error: unknown; Data: string | null; Log: string };
  };
}

/** Runs an ABCI query and returns the response data as text. */
export async function abciQuery(
  net: Network,
  path: string,
  data: string,
  signal?: AbortSignal,
): Promise<string> {
  const r = await call<AbciQueryResult>(net, "abci_query", { path, data: b64encode(data) }, signal);
  const base = r.response.ResponseBase;
  if (base.Error) throw new RpcError(firstLine(base.Log) || "The query failed.", base.Log);
  return base.Data ? b64decode(base.Data) : "";
}

function firstLine(log: string): string {
  // VM errors arrive as a stack dump; the useful part is the panic message.
  const m = /panic: ([^\n]+)/.exec(log) ?? /Data: ([^\n]+)/.exec(log);
  const line = (m?.[1] ?? log.split("\n")[0] ?? "").trim();
  return line.replace(/^.*?: /, (p) => (p.length < 40 ? p : "")).slice(0, 300);
}

/**
 * Parses the output of vm/qeval. Results are printed one per line as
 * `(value type)`, strings in Go syntax: `("a\"b" string)`.
 */
export function parseQEval(out: string): string[] {
  const values: string[] = [];
  for (const line of out.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("(") || !t.endsWith(")")) continue;
    const inner = t.slice(1, -1);
    if (inner.startsWith('"')) {
      const end = closingQuote(inner);
      values.push(unquoteGo(inner.slice(0, end + 1)));
    } else {
      values.push(inner.slice(0, inner.lastIndexOf(" ")));
    }
  }
  return values;
}

function closingQuote(s: string): number {
  for (let i = 1; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === '"') return i;
  }
  throw new RpcError("Malformed string in query result.");
}

/** Decodes a Go interpreted string literal, including the quotes. */
export function unquoteGo(lit: string): string {
  const s = lit.slice(1, -1);
  const bytes: number[] = [];
  const enc = new TextEncoder();
  const push = (str: string) => bytes.push(...enc.encode(str));
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c !== "\\") {
      // Keep surrogate pairs together.
      const cp = s.codePointAt(i)!;
      if (cp > 0xffff) i++;
      push(String.fromCodePoint(cp));
      continue;
    }
    const n = s[++i]!;
    const simple: Record<string, number> = {
      a: 7,
      b: 8,
      f: 12,
      n: 10,
      r: 13,
      t: 9,
      v: 11,
      "\\": 92,
      '"': 34,
      "'": 39,
    };
    if (n in simple) bytes.push(simple[n]!);
    else if (n === "x") {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else if (n === "u" || n === "U") {
      const len = n === "u" ? 4 : 8;
      push(String.fromCodePoint(parseInt(s.slice(i + 1, i + 1 + len), 16)));
      i += len;
    } else if (n >= "0" && n <= "7") {
      bytes.push(parseInt(s.slice(i, i + 3), 8));
      i += 2;
    } else throw new RpcError("Unknown escape in query result.");
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Evaluates `expr` in a package and returns the printed result values. */
export async function qeval(net: Network, pkgPath: string, expr: string, signal?: AbortSignal) {
  return parseQEval(await abciQuery(net, "vm/qeval", `${pkgPath}.${expr}`, signal));
}

/** Calls Render(path) of a realm. */
export function qrender(net: Network, pkgPath: string, path: string, signal?: AbortSignal) {
  return abciQuery(net, "vm/qrender", `${pkgPath}:${path}`, signal);
}

/** Lists the files of a package. */
export async function qfiles(net: Network, pkgPath: string, signal?: AbortSignal) {
  const out = await abciQuery(net, "vm/qfile", pkgPath, signal);
  return out.split("\n").filter(Boolean);
}

/** Reads one file of a package. */
export function qfile(net: Network, pkgPath: string, file: string, signal?: AbortSignal) {
  return abciQuery(net, "vm/qfile", `${pkgPath}/${file}`, signal);
}

interface StatusResult {
  node_info: { network: string };
  sync_info: { latest_block_height: string; latest_block_time: string };
}

export async function chainStatus(net: Network, signal?: AbortSignal) {
  // The node wants named params here; an empty positional list is refused.
  const r = await call<StatusResult>(net, "status", {}, signal);
  return {
    chainId: r.node_info.network,
    height: Number(r.sync_info.latest_block_height),
    time: r.sync_info.latest_block_time,
  };
}

/** ugnot balance of an address. */
export async function balance(net: Network, address: string, signal?: AbortSignal) {
  const out = await abciQuery(net, "bank/balances/" + address, "", signal);
  const m = /(\d+)ugnot/.exec(out);
  return m ? BigInt(m[1]!) : 0n;
}

/** A Go string literal for `s`, for use inside a qeval expression. */
export function goString(s: string): string {
  let out = '"';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (ch === '"' || ch === "\\") out += "\\" + ch;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\r") out += "\\r";
    else if (cp < 0x20 || cp === 0x7f) out += "\\x" + cp.toString(16).padStart(2, "0");
    else out += ch;
  }
  return out + '"';
}
