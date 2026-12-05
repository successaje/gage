// Wallet adapters. The app talks to a small interface so that pages do not
// care whether transactions are signed by Adena or by the local dev key.

import type { Network } from "./networks";

export interface TxResult {
  hash: string;
  height: number;
}

export interface CallMsg {
  func: string;
  args: string[];
  /** ugnot to attach, or 0. */
  send?: number;
}

export interface DeployMsg {
  name: string;
  path: string;
  files: { name: string; body: string }[];
}

export interface WalletAdapter {
  readonly id: "adena" | "dev";
  readonly label: string;
  /** Connects and returns the account address. */
  connect(net: Network): Promise<string>;
  call(net: Network, from: string, msg: CallMsg): Promise<TxResult>;
  deploy(net: Network, from: string, pkg: DeployMsg): Promise<TxResult>;
  onAccountChange?(cb: (address: string) => void): void;
}

/** An error whose message is safe to show to the user as is. */
export class WalletError extends Error {
  constructor(
    message: string,
    public readonly kind: "rejected" | "locked" | "missing" | "network" | "failed" = "failed",
  ) {
    super(message);
    this.name = "WalletError";
  }
}

/** Turns a VM error log into one human sentence. */
export function explainTxError(log: string): string {
  const panic = /gage: ([^\n"]+)/.exec(log);
  if (panic) {
    const m = panic[1]!.trim().replace(/\.$/, "");
    return m.charAt(0).toUpperCase() + m.slice(1) + ".";
  }
  if (/insufficient (funds|coins)/i.test(log))
    return "Your account does not have enough GNOT for this.";
  if (/out of gas/i.test(log)) return "The transaction ran out of gas. Nothing was changed.";
  if (/unauthorized|namespace/i.test(log))
    return "This account is not allowed to deploy to that package path. Use a path under your own address.";
  if (/already exists/i.test(log))
    return "A package already exists at that path. Pick another name.";
  const line = log.split("\n").find((l) => l.trim()) ?? "";
  return line
    ? `The chain rejected the transaction: ${line.trim().slice(0, 200)}`
    : "The chain rejected the transaction.";
}

// ---- Adena ----

interface AdenaResponse<T = Record<string, unknown>> {
  code: number;
  status: "success" | "failure";
  type: string;
  message: string;
  data: T;
}

interface AdenaProvider {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<{ address: string; chainId: string }>>;
  GetNetwork(): Promise<AdenaResponse<{ chainId: string }>>;
  SwitchNetwork(chainId: string): Promise<AdenaResponse>;
  AddNetwork(n: { chainId: string; rpcUrl: string; chainName: string }): Promise<AdenaResponse>;
  DoContract(req: {
    messages: { type: string; value: Record<string, unknown> }[];
    memo?: string;
  }): Promise<AdenaResponse<{ hash?: string; height?: string; error?: unknown; log?: string }>>;
  On(event: "changedAccount" | "changedNetwork", cb: (v: string) => void): void;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

export function adenaInstalled(): boolean {
  return typeof window !== "undefined" && !!window.adena;
}

function adenaFail(r: AdenaResponse): never {
  switch (r.type) {
    case "WALLET_LOCKED":
      throw new WalletError("Adena is locked. Unlock it and try again.", "locked");
    case "CONNECTION_REJECTED":
    case "TRANSACTION_REJECTED":
    case "SWITCH_NETWORK_REJECTED":
    case "ADD_NETWORK_REJECTED":
    case "SIGN_REJECTED":
      throw new WalletError("You cancelled the request in Adena. Nothing was sent.", "rejected");
    case "NO_ACCOUNT":
      throw new WalletError("Adena has no account selected.", "missing");
    case "TRANSACTION_FAILED": {
      const d = r.data as { log?: string; error?: unknown };
      throw new WalletError(explainTxError(String(d.log ?? JSON.stringify(d.error ?? ""))));
    }
  }
  throw new WalletError(r.message || "Adena could not complete the request.");
}

async function adenaEnsureNetwork(a: AdenaProvider, net: Network) {
  const cur = await a.GetNetwork();
  if (cur.status === "success" && cur.data.chainId === net.chainId) return;
  let sw = await a.SwitchNetwork(net.chainId);
  if (sw.status !== "success" && sw.type === "UNADDED_NETWORK") {
    const add = await a.AddNetwork({ chainId: net.chainId, rpcUrl: net.rpc, chainName: net.name });
    if (add.status !== "success") adenaFail(add);
    sw = await a.SwitchNetwork(net.chainId);
  }
  if (sw.status !== "success" && sw.type !== "REDUNDANT_CHANGE_REQUEST") adenaFail(sw);
}

export const adenaWallet: WalletAdapter = {
  id: "adena",
  label: "Adena",
  async connect(net) {
    const a = window.adena;
    if (!a) throw new WalletError("Adena is not installed in this browser.", "missing");
    const est = await a.AddEstablish("Gage");
    if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") adenaFail(est);
    await adenaEnsureNetwork(a, net);
    const acc = await a.GetAccount();
    if (acc.status !== "success") adenaFail(acc);
    return acc.data.address;
  },
  async call(net, from, msg) {
    const a = window.adena;
    if (!a) throw new WalletError("Adena is not installed in this browser.", "missing");
    await adenaEnsureNetwork(a, net);
    const r = await a.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: {
            caller: from,
            send: msg.send ? `${msg.send}ugnot` : "",
            pkg_path: net.registry,
            func: msg.func,
            args: msg.args,
          },
        },
      ],
    });
    if (r.status !== "success") adenaFail(r);
    return { hash: r.data.hash ?? "", height: Number(r.data.height ?? 0) };
  },
  async deploy(net, from, pkg) {
    const a = window.adena;
    if (!a) throw new WalletError("Adena is not installed in this browser.", "missing");
    await adenaEnsureNetwork(a, net);
    const r = await a.DoContract({
      messages: [{ type: "/vm.m_addpkg", value: { creator: from, deposit: "", package: pkg } }],
    });
    if (r.status !== "success") adenaFail(r);
    return { hash: r.data.hash ?? "", height: Number(r.data.height ?? 0) };
  },
  onAccountChange(cb) {
    window.adena?.On("changedAccount", cb);
  },
};

// ---- Local dev wallet ----
//
// Only offered on the local gnodev chain. It signs in the browser with the
// public test key that every gnodev instance funds at genesis, so that the
// app (and its end-to-end tests) work without a browser extension. The key is
// published in the Gno documentation and controls nothing of value.

export const DEV_MNEMONIC =
  "source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast";

/** A second local account (BIP-44 index 1 of the same key), for trying both sides. */
export type DevAccount = 0 | 1;

async function devClient(net: Network, account: DevAccount) {
  if (net.id !== "local") throw new WalletError("The dev wallet only works on the local chain.");
  const [{ GnoWallet, GnoJSONRPCProvider }] = await Promise.all([import("@gnolang/gno-js-client")]);
  const w = await GnoWallet.fromMnemonic(DEV_MNEMONIC, { accountIndex: account });
  w.connect(await GnoJSONRPCProvider.create(net.rpc));
  return w;
}

async function devFee() {
  const { TransactionEndpoint } = await import("@gnolang/tm2-js-client");
  const endpoint: typeof TransactionEndpoint.BROADCAST_TX_COMMIT =
    TransactionEndpoint.BROADCAST_TX_COMMIT;
  return { endpoint };
}

interface CommitResult {
  hash: string;
  height: string;
  check_tx: { ResponseBase: { Error: unknown; Log: string } };
  deliver_tx: { ResponseBase: { Error: unknown; Log: string } };
}

function devResult(r: CommitResult): TxResult {
  for (const part of [r.check_tx, r.deliver_tx]) {
    if (part?.ResponseBase?.Error) throw new WalletError(explainTxError(part.ResponseBase.Log));
  }
  return { hash: r.hash, height: Number(r.height) };
}

function devError(e: unknown): never {
  if (e instanceof WalletError) throw e;
  const msg = e instanceof Error ? `${e.message}\n${(e as { log?: string }).log ?? ""}` : String(e);
  if (/fetch|network|ECONN/i.test(msg))
    throw new WalletError("Cannot reach the local chain. Is gnodev running?", "network");
  throw new WalletError(explainTxError(msg));
}

export function devWallet(account: DevAccount): WalletAdapter {
  return {
    id: "dev",
    label: account === 0 ? "Local dev key" : "Local dev key #2",
    async connect(net) {
      const w = await devClient(net, account);
      return w.getAddress();
    },
    async call(net, _from, msg) {
      try {
        const [w, { endpoint }] = await Promise.all([devClient(net, account), devFee()]);
        const funds = msg.send ? new Map([["ugnot", msg.send]]) : undefined;
        const r = await w.callMethod(net.registry, msg.func, msg.args, endpoint, funds, undefined, {
          gas_wanted: BigInt(50_000_000),
          gas_fee: "1000000ugnot",
        });
        return devResult(r as unknown as CommitResult);
      } catch (e) {
        devError(e);
      }
    },
    async deploy(net, _from, pkg) {
      try {
        const [w, { endpoint }] = await Promise.all([devClient(net, account), devFee()]);
        const r = await w.deployPackage(pkg, endpoint, undefined, undefined, {
          gas_wanted: BigInt(100_000_000),
          gas_fee: "2000000ugnot",
        });
        return devResult(r as unknown as CommitResult);
      } catch (e) {
        devError(e);
      }
    },
  };
}
