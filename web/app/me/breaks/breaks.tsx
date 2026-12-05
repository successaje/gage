"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { CommitLockIcon } from "@/components/brand/icons";
import { BreakRow } from "@/components/layout/break-tray";
import { EmptyState } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { buttonClass } from "@/components/ui/button-class";
import { PageHeader } from "@/components/ui/states";
import { downloadText, receipts } from "@/lib/gno/receipts";
import { usePendingBreaks } from "@/lib/hooks/breaks";
import { useNetwork } from "@/lib/hooks/settings";
import { useWallet } from "@/lib/hooks/wallet";

export function Breaks() {
  const net = useNetwork();
  const { address, requestConnect } = useWallet();
  const { items, height, live } = usePendingBreaks();
  const past = items.filter((i) => !live.includes(i));

  return (
    <>
      <PageHeader
        title="Your breaks"
        actions={
          items.length > 0 ? (
            <Button
              variant="secondary"
              onClick={() =>
                downloadText(
                  `gage-receipts-${net.chainId}.json`,
                  receipts.export(items.map((i) => i.receipt)),
                )
              }
            >
              <Download size={15} aria-hidden="true" /> Export all receipts
            </Button>
          ) : undefined
        }
      >
        Every commit you made from this browser on {net.name}. A receipt holds the input and salt
        you need to reveal, so keep a copy if a pot matters to you.
      </PageHeader>

      {!address ? (
        <EmptyState
          icon={<CommitLockIcon size={30} />}
          title="Connect to see your commits"
          action={<Button onClick={requestConnect}>Connect</Button>}
        >
          Receipts are shown for the connected account.
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CommitLockIcon size={30} />}
          title="You have not committed to anything yet"
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/claims?state=open&sort=stake" className={buttonClass("primary")}>
                Find something to break
              </Link>
              <Link href="/settings" className={buttonClass("ghost")}>
                Import a receipt
              </Link>
            </div>
          }
        >
          When you commit to an input on a claim page, it shows up here with a countdown to the
          reveal. Committed from another device or the CLI? Import the receipt file in Settings.
        </EmptyState>
      ) : (
        <div className="grid gap-10 lg:grid-cols-2">
          <section aria-labelledby="live-h">
            <h2 id="live-h" className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">
              Waiting ({live.length})
            </h2>
            {live.length === 0 ? (
              <p className="text-sm text-muted">Nothing is waiting to be revealed.</p>
            ) : (
              <ul className="space-y-3">
                {live.map((i) => (
                  <BreakRow key={i.receipt.hash} item={i} height={height} />
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="past-h">
            <h2 id="past-h" className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">
              History ({past.length})
            </h2>
            {past.length === 0 ? (
              <p className="text-sm text-muted">
                Revealed and expired commits will be listed here.
              </p>
            ) : (
              <ul className="space-y-3">
                {past.map((i) => (
                  <BreakRow key={i.receipt.hash} item={i} height={height} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
