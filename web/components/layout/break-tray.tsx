"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Download, Trash2 } from "lucide-react";
import { CommitLockIcon, RevealKeyIcon } from "@/components/brand/icons";
import { Amount, EmptyState } from "@/components/ui/basics";
import { BlockCountdown } from "@/components/ui/block-countdown";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { TxExplainer } from "@/components/ui/tx-explainer";
import { downloadText, receipts, type Receipt } from "@/lib/gno/receipts";
import { useBreakActions, usePendingBreaks, type PendingBreak } from "@/lib/hooks/breaks";
import { useProtocol } from "@/lib/hooks/chain";
import { useWallet } from "@/lib/hooks/wallet";

export function receiptFilename(r: Receipt) {
  return `gage-receipt-${r.chainId}-claim${r.claimId}-${r.hash.slice(0, 8)}.json`;
}

/** One pending break: countdown, reveal button, receipt download. */
export function BreakRow({
  item,
  height,
  onRevealed,
}: {
  item: PendingBreak;
  height: number;
  onRevealed?(r: { broke: boolean; payout: number }): void;
}) {
  const { receipt: r, chain, phase } = item;
  const { reveal } = useBreakActions();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);

  return (
    <li className="rounded-md border border-border bg-bg p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/claims/${r.claimId}`}
            className="block truncate text-sm font-medium hover:text-ember-ink"
          >
            {r.title ?? `Claim #${r.claimId}`}
          </Link>
          <p className="tnum mt-0.5 truncate text-xs text-muted" title={r.input}>
            input: {r.input === "" ? "(empty)" : r.input}
          </p>
        </div>
        <div className="flex shrink-0">
          <button
            type="button"
            aria-label="Download receipt"
            onClick={() => downloadText(receiptFilename(r), receipts.export([r]))}
            className="grid size-8 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text pointer-coarse:size-11"
          >
            <Download size={15} aria-hidden="true" />
          </button>
          {(phase === "closed" ||
            phase === "broke" ||
            phase === "held" ||
            phase === "unconfirmed") && (
            <button
              type="button"
              aria-label="Remove receipt"
              onClick={() => receipts.remove(r.hash)}
              className="grid size-8 place-items-center rounded text-muted hover:bg-surface-2 hover:text-broken-ink pointer-coarse:size-11"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {phase === "waiting" && chain && (
          <BlockCountdown
            from={chain.height}
            to={chain.revealFrom}
            height={height}
            label="until you can reveal"
          />
        )}
        {phase === "ready" && chain && (
          <>
            <BlockCountdown
              from={chain.revealFrom}
              to={chain.revealUntil}
              height={height}
              tone="expiring"
              label="left to reveal"
            />
            <motion.div
              initial={{ boxShadow: "0 0 0 0 rgb(255 122 61 / 0.6)" }}
              animate={{ boxShadow: "0 0 0 10px rgb(255 122 61 / 0)" }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              className="rounded-md"
            >
              <Button size="sm" onClick={() => setConfirm(true)}>
                <RevealKeyIcon size={16} /> Reveal
              </Button>
            </motion.div>
          </>
        )}
        {phase === "unconfirmed" && (
          <p className="text-xs text-muted">
            Saved in this browser. The commit has not appeared on chain. If you cancelled it, remove
            this receipt.
          </p>
        )}
        {phase === "closed" && (
          <p className="text-xs text-muted">
            The reveal window for this commit has closed, or the claim is no longer open. Nothing
            was lost but gas. If the claim is still open you can commit again.
          </p>
        )}
        {phase === "broke" && (
          <p className="text-xs text-held-ink">You broke this claim and were paid.</p>
        )}
        {phase === "held" && (
          <p className="text-xs text-muted">Revealed. The claim held against this input.</p>
        )}
      </div>

      <TxExplainer
        open={confirm}
        onOpenChange={setConfirm}
        title="Reveal your input"
        confirmLabel="Reveal"
        explanation={{
          send: "Your input and salt, in the open. No GNOT.",
          to: "The Gage registry, which runs the claim on your input.",
          get: "The whole pot, in this same transaction, if the claim fails on your input.",
          risk: "If the claim holds, you get nothing and this commit is used up. If someone else's reveal lands first, yours fails and costs only gas.",
          undo: "No. Once revealed, your input is public.",
        }}
        onConfirm={async () => {
          const res = await reveal(r);
          onRevealed?.(res);
          toast(
            res.broke
              ? {
                  kind: "success",
                  title: "Claim broken",
                  body: "The pot was sent to your account.",
                }
              : {
                  kind: "info",
                  title: "The claim held",
                  body: "That input did not break it on chain.",
                },
          );
        }}
      />
      {phase === "broke" && null}
    </li>
  );
}

export function BreakTray({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(o: boolean): void;
}) {
  const { address, requestConnect } = useWallet();
  const { items, height, live } = usePendingBreaks();
  const params = useProtocol();
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Your breaks"
      description="Commits waiting to be revealed. Receipts are stored in this browser."
    >
      {!address ? (
        <EmptyState
          icon={<CommitLockIcon size={28} />}
          title="Connect to see your commits"
          action={<Button onClick={requestConnect}>Connect</Button>}
        >
          Receipts are tied to the account that made the commit.
        </EmptyState>
      ) : live.length === 0 ? (
        <EmptyState icon={<CommitLockIcon size={28} />} title="Nothing waiting">
          When you commit to an input, it appears here with a countdown to the reveal
          {params.data ? ` (${params.data.revealDelay} blocks)` : ""}.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {live.map((i) => (
            <BreakRow key={i.receipt.hash} item={i} height={height} />
          ))}
        </ul>
      )}
      <div className="mt-6 flex items-center justify-between text-sm">
        <Link
          href="/me/breaks"
          onClick={() => onOpenChange(false)}
          className="text-ember-ink hover:underline"
        >
          All receipts and history{items.length > 0 ? ` (${items.length})` : ""}
        </Link>
        <Link
          href="/settings"
          onClick={() => onOpenChange(false)}
          className="text-muted hover:text-text"
        >
          Import a receipt
        </Link>
      </div>
    </Sheet>
  );
}
