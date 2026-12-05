// Break receipts: everything needed to reveal a commit. A receipt is saved
// in localStorage BEFORE the commit transaction is sent, so a crash or a
// closed tab can never lose the salt. The file format is shared with the CLI
// (see cli/README.md).

export interface Receipt {
  version: 1;
  chainId: string;
  registry: string;
  claimId: number;
  input: string;
  salt: string;
  hash: string;
  challenger: string;
  /** Height of the commit transaction, 0 until it is known. */
  commitHeight: number;
  createdAt: string;
  /** Web-only bookkeeping; ignored by the CLI. */
  title?: string;
  status?: "saved" | "committed" | "revealed-broke" | "revealed-held" | "abandoned";
}

const KEY = "gage.receipts.v1";

type Listener = () => void;
const listeners = new Set<Listener>();

function read(): Receipt[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter(isReceipt) : [];
  } catch {
    return [];
  }
}

function write(list: Receipt[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  cache = null;
  listeners.forEach((l) => l());
}

export function isReceipt(x: unknown): x is Receipt {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  return (
    r.version === 1 &&
    typeof r.chainId === "string" &&
    typeof r.registry === "string" &&
    typeof r.claimId === "number" &&
    typeof r.input === "string" &&
    typeof r.salt === "string" &&
    typeof r.hash === "string" &&
    /^[0-9a-f]{64}$/.test(r.hash) &&
    typeof r.challenger === "string"
  );
}

let cache: Receipt[] | null = null;
const EMPTY: Receipt[] = [];

export const receipts = {
  /** Stable snapshot for useSyncExternalStore. */
  all(): Receipt[] {
    if (typeof localStorage === "undefined") return EMPTY;
    cache ??= read();
    return cache;
  },
  subscribe(l: Listener) {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        cache = null;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  },
  save(r: Receipt) {
    const list = read().filter((x) => x.hash !== r.hash);
    list.push(r);
    write(list);
  },
  update(hash: string, patch: Partial<Receipt>) {
    write(read().map((x) => (x.hash === hash ? { ...x, ...patch } : x)));
  },
  remove(hash: string) {
    write(read().filter((x) => x.hash !== hash));
  },
  /** Merges receipts from a file; returns how many were new. */
  import(text: string): number {
    const parsed = JSON.parse(text) as unknown;
    const incoming = (Array.isArray(parsed) ? parsed : [parsed]).filter(isReceipt);
    if (incoming.length === 0) throw new Error("That file contains no Gage receipts.");
    const list = read();
    let added = 0;
    for (const r of incoming) {
      if (!list.some((x) => x.hash === r.hash)) {
        list.push({ ...r, status: r.status ?? "committed" });
        added++;
      }
    }
    write(list);
    return added;
  },
  export(list: Receipt[]): string {
    return JSON.stringify(list.length === 1 ? list[0] : list, null, 2) + "\n";
  },
};

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
