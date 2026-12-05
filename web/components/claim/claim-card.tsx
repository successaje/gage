"use client";

import Link from "next/link";
import { Amount, AddressChip, Badge, Skeleton, StatePill } from "@/components/ui/basics";
import { BlockSpan } from "@/components/ui/block-countdown";
import { cn } from "@/lib/cn";
import { formatInt } from "@/lib/format";
import type { ClaimSummary } from "@/lib/gno/registry";

export const isExample = (title: string) => /^example[:\s]/i.test(title);
export const cleanTitle = (title: string) => title.replace(/^example:\s*/i, "");

/** What the big number on a claim means depends on its state. */
export function claimAmount(c: ClaimSummary): { label: string; ugnot: number } {
  if (c.state === "broken") return { label: "Paid to breaker", ugnot: c.payout };
  if (c.state === "held") return { label: "At stake", ugnot: 0 };
  return { label: "At stake", ugnot: c.pot };
}

export function ClaimCard({ claim: c, className }: { claim: ClaimSummary; className?: string }) {
  const live = c.state === "open" || c.state === "expiring";
  const amt = claimAmount(c);
  return (
    <Link
      href={`/claims/${c.id}`}
      className={cn(
        "group flex flex-col rounded-lg border border-border bg-surface-1 p-5 transition-[border-color,transform] duration-150",
        "hover:-translate-y-0.5 hover:border-border-strong",
        live ? "staked" : "shadow-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <StatePill state={c.state} />
        <span className="flex items-center gap-2">
          {isExample(c.title) && <Badge>Example</Badge>}
          <span className="tnum text-xs text-muted">#{c.id}</span>
        </span>
      </div>
      <h3 className="mt-4 line-clamp-2 min-h-[3.25rem] text-base font-medium leading-[1.625rem] group-hover:text-ember-ink">
        {cleanTitle(c.title)}
      </h3>
      <p className="tnum mt-1 truncate text-xs text-muted" title={c.target}>
        {c.target}
      </p>
      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted">{c.state === "held" ? "Standing earned" : amt.label}</p>
          <p className="mt-0.5 text-2xl font-medium">
            {c.state === "held" ? (
              <span className="tnum">{formatInt(c.standing)}</span>
            ) : (
              <Amount ugnot={amt.ugnot} />
            )}
          </p>
        </div>
        <div className="text-right text-xs text-muted">
          {live && (
            <p>
              <BlockSpan blocks={c.expiry - c.height} /> left
            </p>
          )}
          {c.state === "broken" && <p className="tnum">block {formatInt(c.brokenHeight)}</p>}
          {c.state === "held" && (
            <p className="tnum">held {formatInt(c.expiry - c.openedHeight)} blocks</p>
          )}
          <p className="mt-0.5 tnum">
            {c.commits} {c.commits === 1 ? "attempt" : "attempts"}
          </p>
        </div>
      </div>
      <div className="mt-4 border-t border-border pt-3">
        <span className="pointer-events-none">
          <AddressChip address={c.author} link={false} copy={false} />
        </span>
      </div>
    </Link>
  );
}

export function ClaimCardSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-5">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="mt-4 h-5 w-full" />
      <Skeleton className="mt-2 h-5 w-2/3" />
      <Skeleton className="mt-8 h-8 w-28" />
      <Skeleton className="mt-6 h-5 w-32" />
    </div>
  );
}

export function ClaimRow({ claim: c }: { claim: ClaimSummary }) {
  const amt = claimAmount(c);
  return (
    <tr className="hover:bg-surface-1">
      <td className="tnum text-muted">#{c.id}</td>
      <td className="max-w-[22rem]">
        <Link href={`/claims/${c.id}`} className="font-medium hover:text-ember-ink">
          {cleanTitle(c.title)}
        </Link>
        {isExample(c.title) && <Badge className="ml-2">Example</Badge>}
        <p className="tnum truncate text-xs text-muted">{c.target}</p>
      </td>
      <td>
        <StatePill state={c.state} />
      </td>
      <td className="text-right">
        <Amount ugnot={amt.ugnot} />
      </td>
      <td className="text-right text-muted">
        {c.state === "open" || c.state === "expiring" ? (
          <BlockSpan blocks={c.expiry - c.height} />
        ) : (
          "–"
        )}
      </td>
      <td className="tnum text-right text-muted">{c.commits}</td>
      <td>
        <AddressChip address={c.author} copy={false} />
      </td>
    </tr>
  );
}
