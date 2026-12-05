"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { commitHash, newSalt } from "@/lib/gno/commit";
import { receipts, type Receipt } from "@/lib/gno/receipts";
import { registry, type CommitRecord } from "@/lib/gno/registry";
import { WalletError } from "@/lib/gno/wallet";
import { useReceipts } from "./chain";
import { useNetwork } from "./settings";
import { useWallet } from "./wallet";

export type BreakPhase =
  | "unconfirmed" // receipt saved, commit not seen on chain (yet)
  | "waiting" // committed, reveal not open yet
  | "ready" // reveal window is open
  | "closed" // window passed or claim no longer open
  | "broke" // revealed and won
  | "held"; // revealed, claim held

export interface PendingBreak {
  receipt: Receipt;
  phase: BreakPhase;
  chain?: CommitRecord;
}

/** The connected account's receipts, joined with what the chain says. */
export function usePendingBreaks() {
  const net = useNetwork();
  const { address } = useWallet();
  const mine = useReceipts().filter((r) => !address || r.challenger === address);
  const q = useQuery({
    queryKey: [net.id, "pendingCommits", address],
    queryFn: ({ signal }) => registry.pendingCommits(net, address!, signal),
    enabled: !!address && !!net.registry && mine.length > 0,
    refetchInterval: Math.max(1000, net.blockSeconds * 1000),
  });

  const items = useMemo<PendingBreak[]>(() => {
    const height = q.data?.height ?? 0;
    return mine
      .map((receipt): PendingBreak => {
        if (receipt.status === "revealed-broke") return { receipt, phase: "broke" };
        if (receipt.status === "revealed-held") return { receipt, phase: "held" };
        const chain = q.data?.items.find((c) => c.hash === receipt.hash);
        if (chain)
          return { receipt, chain, phase: height >= chain.revealFrom ? "ready" : "waiting" };
        if (!q.data) return { receipt, phase: "unconfirmed" };
        // Not among the live commits: either never landed, or its window closed.
        return { receipt, phase: receipt.commitHeight > 0 ? "closed" : "unconfirmed" };
      })
      .sort((a, b) => b.receipt.createdAt.localeCompare(a.receipt.createdAt));
  }, [mine, q.data]);

  return {
    items,
    height: q.data?.height ?? 0,
    live: items.filter(
      (i) => i.phase === "waiting" || i.phase === "ready" || i.phase === "unconfirmed",
    ),
    ready: items.filter((i) => i.phase === "ready").length,
  };
}

export function useBreakActions() {
  const net = useNetwork();
  const { address, call } = useWallet();

  /** Saves the receipt first, then sends the commit. */
  const commit = useCallback(
    async (claimId: number, title: string, input: string): Promise<Receipt> => {
      if (!address) throw new WalletError("Connect a wallet first.", "missing");
      const salt = newSalt();
      const hash = await commitHash(input, salt, address, claimId);
      const receipt: Receipt = {
        version: 1,
        chainId: net.chainId,
        registry: net.registry,
        claimId,
        input,
        salt,
        hash,
        challenger: address,
        commitHeight: 0,
        createdAt: new Date().toISOString(),
        title,
        status: "saved",
      };
      receipts.save(receipt); // before anything is sent
      try {
        const tx = await call({ func: "Commit", args: [String(claimId), hash] });
        receipts.update(hash, { status: "committed", commitHeight: tx.height });
        return { ...receipt, status: "committed", commitHeight: tx.height };
      } catch (e) {
        // If the wallet or the chain definitely refused, the receipt is useless.
        // On a network error the commit may still have landed, so keep it.
        if (e instanceof WalletError && e.kind !== "network") receipts.remove(hash);
        throw e;
      }
    },
    [address, call, net],
  );

  /** Reveals a receipt and reports whether the claim broke. */
  const reveal = useCallback(
    async (r: Receipt): Promise<{ broke: boolean; payout: number }> => {
      await call({ func: "Reveal", args: [String(r.claimId), r.input, r.salt] });
      const claim = await registry.claim(net, r.claimId);
      const broke =
        claim.state === "broken" &&
        claim.brokenBy === r.challenger &&
        claim.brokenInput === r.input;
      receipts.update(r.hash, { status: broke ? "revealed-broke" : "revealed-held" });
      return { broke, payout: broke ? claim.payout : 0 };
    },
    [call, net],
  );

  return { commit, reveal };
}
