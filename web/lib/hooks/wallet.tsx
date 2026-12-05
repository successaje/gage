"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  adenaWallet,
  devWallet,
  type CallMsg,
  type DeployMsg,
  type TxResult,
  type WalletAdapter,
} from "@/lib/gno/wallet";
import { useNetwork } from "./settings";

export type WalletChoice = "adena" | "dev" | "dev2";

interface WalletCtx {
  address: string | null;
  choice: WalletChoice | null;
  label: string | null;
  connecting: boolean;
  /** Opens the connect dialog; resolves once connected (or rejects). */
  requestConnect(): void;
  connectOpen: boolean;
  setConnectOpen(open: boolean): void;
  connect(choice: WalletChoice): Promise<string>;
  disconnect(): void;
  call(msg: CallMsg): Promise<TxResult>;
  deploy(pkg: DeployMsg): Promise<TxResult>;
}

const Ctx = createContext<WalletCtx | null>(null);

function adapterFor(choice: WalletChoice): WalletAdapter {
  if (choice === "adena") return adenaWallet;
  return devWallet(choice === "dev" ? 0 : 1);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const net = useNetwork();
  const qc = useQueryClient();
  const [address, setAddress] = useState<string | null>(null);
  const [choice, setChoice] = useState<WalletChoice | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [adapter, setAdapter] = useState<WalletAdapter | null>(null);

  const connect = useCallback(
    async (c: WalletChoice) => {
      setConnecting(true);
      try {
        const a = adapterFor(c);
        const addr = await a.connect(net);
        setAdapter(a);
        setAddress(addr);
        setChoice(c);
        localStorage.setItem("gage.wallet", c);
        a.onAccountChange?.((next) => setAddress(next));
        setConnectOpen(false);
        return addr;
      } finally {
        setConnecting(false);
      }
    },
    [net],
  );

  const disconnect = useCallback(() => {
    setAdapter(null);
    setAddress(null);
    setChoice(null);
    localStorage.removeItem("gage.wallet");
  }, []);

  // Restore the previous session quietly. The dev wallet only exists on the
  // local chain, so switching network away from it disconnects.
  useEffect(() => {
    const restore = async () => {
      const saved = localStorage.getItem("gage.wallet") as WalletChoice | null;
      if (!saved) return;
      if (saved === "adena" && !window.adena) return;
      try {
        if (saved !== "adena" && net.id !== "local") throw new Error("dev wallet off local chain");
        await connect(saved);
      } catch {
        disconnect();
      }
    };
    void restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net.id]);

  const after = useCallback(
    async (p: Promise<TxResult>) => {
      const r = await p;
      // Everything on screen may have changed; refetch it.
      await qc.invalidateQueries();
      return r;
    },
    [qc],
  );

  const value = useMemo<WalletCtx>(
    () => ({
      address,
      choice,
      label: adapter?.label ?? null,
      connecting,
      connectOpen,
      setConnectOpen,
      requestConnect: () => setConnectOpen(true),
      connect,
      disconnect,
      call(msg) {
        if (!adapter || !address) throw new Error("Connect a wallet first.");
        return after(adapter.call(net, address, msg));
      },
      deploy(pkg) {
        if (!adapter || !address) throw new Error("Connect a wallet first.");
        return after(adapter.deploy(net, address, pkg));
      },
    }),
    [address, choice, adapter, connecting, connectOpen, connect, disconnect, net, after],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}
