"use client";

import Link from "next/link";
import { useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { LogOut, Settings, User, Wallet } from "lucide-react";
import { Amount, Avatar } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatInt, shortAddress } from "@/lib/format";
import { useBalance, useProfile } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";
import { useWallet, type WalletChoice } from "@/lib/hooks/wallet";
import { adenaInstalled, WalletError } from "@/lib/gno/wallet";

export function ConnectDialog() {
  const net = useNetwork();
  const { connectOpen, setConnectOpen, connect, connecting } = useWallet();
  const [error, setError] = useState<string | null>(null);
  // The dialog only ever opens in the browser, so this is safe to read here.
  const hasAdena = connectOpen && adenaInstalled();

  const go = async (c: WalletChoice) => {
    setError(null);
    try {
      await connect(c);
    } catch (e) {
      setError(e instanceof WalletError ? e.message : "Could not connect. Try again.");
    }
  };

  const option =
    "flex w-full items-center gap-3 rounded-md border border-border-strong p-3.5 text-left hover:border-ember hover:bg-surface-2 disabled:opacity-50";

  return (
    <Dialog
      open={connectOpen}
      onOpenChange={(o) => {
        setError(null);
        setConnectOpen(o);
      }}
      title="Connect a wallet"
      description={`You only need a wallet to stake, commit or reveal. Reading is always free. Network: ${net.name}.`}
    >
      <div className="space-y-2.5">
        {hasAdena ? (
          <button className={option} onClick={() => go("adena")} disabled={connecting}>
            <Wallet size={20} className="text-ember-ink" aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium">Adena</span>
              <span className="block text-xs text-muted">Browser wallet for Gno.land</span>
            </span>
          </button>
        ) : (
          <a className={option} href="https://adena.app" target="_blank" rel="noreferrer">
            <Wallet size={20} className="text-muted" aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium">Get Adena</span>
              <span className="block text-xs text-muted">
                Adena is not installed in this browser. Install it, then reload this page.
              </span>
            </span>
          </a>
        )}
        {net.id === "local" && (
          <>
            <p className="pt-2 text-xs text-muted">
              Local chain only: sign with the public gnodev test key. It holds play money on your
              own machine and nothing else.
            </p>
            <button className={option} onClick={() => go("dev")} disabled={connecting}>
              <User size={20} className="text-ember-ink" aria-hidden="true" />
              <span>
                <span className="block text-sm font-medium">Local dev key</span>
                <span className="block text-xs text-muted">Author of the example claims</span>
              </span>
            </button>
            <button className={option} onClick={() => go("dev2")} disabled={connecting}>
              <User size={20} className="text-ember-ink" aria-hidden="true" />
              <span>
                <span className="block text-sm font-medium">Local dev key #2</span>
                <span className="block text-xs text-muted">
                  A second account, to play the challenger
                </span>
              </span>
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-broken-ink">
          {error}
        </p>
      )}
    </Dialog>
  );
}

export function AccountButton() {
  const { address, requestConnect, disconnect, label } = useWallet();
  const profile = useProfile(address);
  const bal = useBalance(address);

  if (!address) {
    return (
      <Button size="sm" onClick={requestConnect}>
        Connect
      </Button>
    );
  }
  const item =
    "flex h-9 cursor-default select-none items-center gap-2.5 rounded-sm px-2.5 text-sm outline-none data-[highlighted]:bg-surface-2 pointer-coarse:h-11";
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Account ${address}`}
        className="inline-flex h-8 items-center gap-2 rounded-md border border-border-strong bg-surface-2 pl-1.5 pr-2.5 hover:border-muted pointer-coarse:h-11"
      >
        <Avatar address={address} size={20} />
        <span className="tnum whitespace-nowrap text-sm">{shortAddress(address, 5, 4)}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-64 rounded-md border border-border-strong bg-surface-1 p-1 shadow-card data-[state=open]:animate-[rise-in_150ms_var(--ease-out)]"
        >
          <div className="px-2.5 py-2.5">
            <p className="text-xs text-muted">{label}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <dt className="text-xs text-muted">Balance</dt>
                <dd className="text-sm">
                  {bal.data !== undefined ? <Amount ugnot={bal.data} /> : "…"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Standing</dt>
                <dd className="tnum text-sm">
                  {profile.data ? formatInt(profile.data.standing) : "…"}
                </dd>
              </div>
            </dl>
          </div>
          <Menu.Separator className="my-1 h-px bg-border" />
          <Menu.Item asChild className={item}>
            <Link href={`/u/${address}`}>
              <User size={15} aria-hidden="true" /> Profile
            </Link>
          </Menu.Item>
          <Menu.Item asChild className={item}>
            <Link href="/settings">
              <Settings size={15} aria-hidden="true" /> Settings
            </Link>
          </Menu.Item>
          <Menu.Item className={item} onSelect={disconnect}>
            <LogOut size={15} aria-hidden="true" /> Disconnect
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
