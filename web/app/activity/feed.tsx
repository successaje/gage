"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AddressChip,
  Amount,
  EmptyState,
  Skeleton,
  Timeline,
  TimelineItem,
} from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { ChainError, PageHeader } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { formatInt, timeAgo } from "@/lib/format";
import type { Activity } from "@/lib/gno/registry";
import { useActivity } from "@/lib/hooks/chain";

const FILTERS = [
  { id: "all", label: "Everything", kinds: null },
  { id: "stakes", label: "Stakes", kinds: ["stake", "topup", "extend"] },
  { id: "attempts", label: "Commits and reveals", kinds: ["commit", "attempt"] },
  { id: "breaks", label: "Breaks", kinds: ["break"] },
  { id: "held", label: "Held", kinds: ["held", "withdraw"] },
] as const;

const verb: Record<Activity["kind"], string> = {
  register: "registered",
  stake: "opened",
  topup: "backed",
  extend: "extended the expiry of",
  commit: "committed to an input on",
  attempt: "revealed an input that did not break",
  break: "broke",
  held: "settled as Held",
  withdraw: "was refunded from",
};

export function ActivityFeed() {
  const [limit, setLimit] = useState(50);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const q = useActivity(limit);
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds as readonly string[] | null;
  // "register" is left out of the feed: an unstaked claim is not news.
  const items = (q.data?.items ?? []).filter(
    (a) => a.kind !== "register" && (!kinds || kinds.includes(a.kind)),
  );

  return (
    <>
      <PageHeader title="Activity">
        What has happened in the registry, newest first, read from its own log on chain.
      </PageHeader>
      <div role="group" aria-label="Filter activity" className="mb-8 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "h-9 rounded-full border px-3.5 text-sm transition-colors pointer-coarse:h-11",
              filter === f.id
                ? "border-ember bg-ember text-on-accent"
                : "border-border-strong text-muted hover:text-text",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      {q.isError ? (
        <ChainError error={q.error} retry={() => q.refetch()} />
      ) : !q.data ? (
        <div className="space-y-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full max-w-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={q.data.total === 0 ? "Nothing has happened yet" : "No activity of this kind yet"}
        >
          Stakes, commits, reveals, breaks and settlements appear here as they land on chain.
        </EmptyState>
      ) : (
        <div className="max-w-3xl">
          <Timeline>
            {items.map((a) => (
              <TimelineItem
                key={a.seq}
                tone={
                  a.kind === "break"
                    ? "broken"
                    : a.kind === "held"
                      ? "held"
                      : a.kind === "stake" || a.kind === "topup"
                        ? "ember"
                        : "muted"
                }
                title={
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <AddressChip address={a.actor} copy={false} />
                    <span className="text-muted">{verb[a.kind]}</span>
                    <Link href={`/claims/${a.claim}`} className="font-medium hover:text-ember-ink">
                      {a.title.replace(/^example:\s*/i, "")}
                    </Link>
                    {a.amount > 0 && (
                      <>
                        <span className="text-muted">
                          {a.kind === "break" ? "for" : a.kind === "held" ? "returning" : "with"}
                        </span>
                        <Amount ugnot={a.amount} />
                      </>
                    )}
                  </span>
                }
                meta={`block ${formatInt(a.height)} · ${timeAgo(a.time)}`}
              />
            ))}
          </Timeline>
          {q.data.total > limit && (
            <Button
              variant="secondary"
              className="mt-8"
              loading={q.isFetching}
              onClick={() => setLimit((l) => Math.min(100, l + 50))}
              disabled={limit >= 100}
            >
              {limit >= 100 ? "Showing the latest 100 events" : "Show more"}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
