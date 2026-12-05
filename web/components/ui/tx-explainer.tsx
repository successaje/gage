"use client";

import { useState } from "react";
import { WalletError } from "@/lib/gno/wallet";
import { useWallet } from "@/lib/hooks/wallet";
import { Button } from "./button";
import { Dialog } from "./dialog";

export interface TxExplanation {
  /** What leaves the user's account, in plain words. */
  send: React.ReactNode;
  /** Where it goes. */
  to: React.ReactNode;
  /** What they get for it. */
  get: React.ReactNode;
  /** What can happen to it afterwards. */
  risk: React.ReactNode;
  /** Whether it can be undone. */
  undo: React.ReactNode;
}

/**
 * The dialog shown before every signature. It answers the same five
 * questions every time, then asks the wallet to sign.
 */
export function TxExplainer({
  open,
  onOpenChange,
  title,
  explanation,
  confirmLabel,
  onConfirm,
  danger,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  explanation: TxExplanation;
  confirmLabel: string;
  /** Throw a WalletError to show its message. */
  onConfirm(): Promise<void>;
  danger?: boolean;
}) {
  const { address, requestConnect, label } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows: [string, React.ReactNode][] = [
    ["You send", explanation.send],
    ["To", explanation.to],
    ["You get", explanation.get],
    ["What can happen", explanation.risk],
    ["Can it be undone?", explanation.undo],
    [
      "Network costs",
      "A gas fee, plus a small refundable storage deposit for the bytes this adds to the chain. Your wallet shows the exact amounts before you sign.",
    ],
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!busy) {
          setError(null);
          onOpenChange(o);
        }
      }}
      title={title}
      description="Read this before you sign."
      className="max-w-lg"
    >
      <dl className="divide-y divide-border rounded-md border border-border text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 px-3.5 py-2.5">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-broken-ink/40 px-3 py-2 text-sm text-broken-ink"
        >
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
          Cancel
        </Button>
        {address ? (
          <Button
            variant={danger ? "danger" : "primary"}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm();
                onOpenChange(false);
              } catch (e) {
                setError(
                  e instanceof WalletError || e instanceof Error
                    ? e.message
                    : "Something went wrong. Nothing was sent.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? `Waiting for ${label ?? "wallet"}…` : confirmLabel}
          </Button>
        ) : (
          <Button onClick={requestConnect}>Connect a wallet to continue</Button>
        )}
      </div>
    </Dialog>
  );
}
