"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cleanTitle, isExample } from "@/components/claim/claim-card";
import { TryConsole } from "@/components/claim/try-console";
import { Amount, AddressChip, Badge, Skeleton, StatePill } from "@/components/ui/basics";
import { BlockSpan } from "@/components/ui/block-countdown";
import { CountUp } from "@/components/fx/motion";
import { cn } from "@/lib/cn";
import { formatGnot, formatInt, shortAddress } from "@/lib/format";
import { NotDeployedError } from "@/lib/gno/registry";
import { useActivity, useClaim, useClaims, useStats } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";

const fmtGnot = (n: number) => formatGnot(n);

function StatCell({
  label,
  value,
  format,
  accent,
}: {
  label: string;
  value: number | undefined;
  format: (n: number) => string;
  accent?: boolean;
}) {
  return (
    <div className="bg-[color-mix(in_srgb,var(--surface-1)_70%,transparent)] px-5 py-5 backdrop-blur-md sm:px-6">
      <dt className="text-xs uppercase tracking-wider text-muted">{label}</dt>
      <dd
        className={cn(
          "tnum mt-2 block min-h-10 text-3xl font-medium tracking-tight",
          accent && "text-ember-ink",
        )}
      >
        {value === undefined ? (
          <Skeleton className="h-9 w-20" />
        ) : (
          <CountUp value={value} format={format} />
        )}
      </dd>
    </div>
  );
}

/** Four numbers read from the chain. Heights are reserved so nothing shifts. */
export function LiveStrip() {
  const net = useNetwork();
  const stats = useStats();
  const s = stats.data;

  if (stats.isError) {
    return (
      <p className="mt-16 rounded-xl border border-border bg-surface-1 px-5 py-4 text-sm text-muted">
        {stats.error instanceof NotDeployedError
          ? `Gage is not deployed on ${net.name} yet, so there are no live numbers to show.`
          : `Live numbers are unavailable: ${net.name} is not answering.`}{" "}
        <Link href="/settings" className="text-ember-ink hover:underline">
          Network settings
        </Link>
      </p>
    );
  }
  const empty = s && s.open + s.broken + s.held === 0;
  return (
    <div className="mt-16">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border lg:grid-cols-4">
        <StatCell label="GNOT at stake" value={s?.locked} format={fmtGnot} accent />
        <StatCell label="Open claims" value={s?.open} format={formatInt} />
        <StatCell label="Claims broken" value={s?.broken} format={formatInt} />
        <StatCell label="Claims held" value={s?.held} format={formatInt} />
      </dl>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span className="live-dot" aria-hidden="true" />
        {empty
          ? `Nothing is at stake on ${net.name} yet. The first gage has not been thrown down.`
          : `Read from ${net.name} (${net.chainId}) just now.`}
      </p>
    </div>
  );
}

const VERB: Record<string, string> = {
  register: "registered",
  stake: "staked on",
  topup: "added to",
  extend: "extended",
  commit: "committed against",
  attempt: "tried to break",
  break: "broke",
  held: "held",
  withdraw: "withdrew from",
};

/** The latest registry events, scrolling. Hidden when there are none. */
export function ActivityTicker() {
  const activity = useActivity(12);
  const items = activity.data?.items ?? [];
  if (items.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined}>
      {items.map((a) => (
        <li
          key={a.seq}
          className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-muted"
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              a.kind === "break" ? "bg-broken" : a.kind === "held" ? "bg-held" : "bg-ember",
            )}
          />
          <span className="tnum text-text/80">{shortAddress(a.actor)}</span>
          {VERB[a.kind] ?? a.kind}
          <Link
            href={`/claims/${a.claim}`}
            tabIndex={hidden ? -1 : undefined}
            className="text-text/80 hover:text-ember-ink"
          >
            #{a.claim}
          </Link>
          {a.amount > 0 && <span className="tnum text-ember-ink">{formatGnot(a.amount)} GNOT</span>}
          <span className="tnum text-xs">block {formatInt(a.height)}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Latest activity on chain" className="marquee border-y border-border py-4">
      {row(false)}
      {row(true)}
    </section>
  );
}

/** The open claim with the largest pot, with a working try-it console. */
export function FeaturedClaim() {
  const claims = useClaims("open");
  const top = useMemo(
    () => [...(claims.data ?? [])].sort((a, b) => b.pot - a.pot)[0],
    [claims.data],
  );
  const detail = useClaim(top?.id ?? 0);
  const [input, setInput] = useState("");

  if (claims.isError) return null;
  if (claims.isLoading) {
    return (
      <section aria-label="A live claim">
        <Skeleton className="h-80 w-full rounded-2xl" />
      </section>
    );
  }
  if (!top) {
    return (
      <section
        aria-labelledby="featured"
        className="rounded-2xl border border-dashed border-border-strong p-12 text-center"
      >
        <h2 id="featured" className="display text-2xl">
          No claim is open right now
        </h2>
        <p className="mx-auto mt-2 max-w-md text-muted">
          When someone stakes behind a claim, the largest one appears here with a console you can
          try inputs in.
        </p>
        <Link
          href="/new"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ember-ink hover:underline"
        >
          Throw down the first one <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </section>
    );
  }
  return (
    <section aria-labelledby="featured">
      <p className="eyebrow">Live from the chain</p>
      <h2 id="featured" className="display mt-4 text-3xl sm:text-4xl">
        Try one right now
      </h2>
      <p className="mt-3 max-w-xl text-muted">
        This is the open claim with the most at stake. The console below queries the chain directly.
      </p>
      <div className="staked mt-10 grid gap-8 rounded-2xl border border-border bg-surface-1 p-6 lg:grid-cols-2 lg:p-10">
        <div>
          <div className="flex items-center gap-2">
            <StatePill state={top.state} />
            {isExample(top.title) && <Badge>Example</Badge>}
          </div>
          <h3 className="mt-4 text-xl font-medium">
            <Link href={`/claims/${top.id}`} className="hover:text-ember-ink">
              {cleanTitle(top.title)}
            </Link>
          </h3>
          <p className="mt-2 text-muted">{detail.data?.property ?? " "}</p>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">At stake</dt>
              <dd className="mt-1 text-3xl font-medium">
                <Amount ugnot={top.pot} />
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Expires in</dt>
              <dd className="mt-2">
                <BlockSpan blocks={top.expiry - top.height} />
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Author</dt>
              <dd className="mt-1.5">
                <AddressChip address={top.author} copy={false} />
              </dd>
            </div>
          </dl>
          <Link
            href={`/claims/${top.id}`}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-ember-ink hover:underline"
          >
            Read the source and break it <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <div className="rounded-xl border border-border bg-bg p-5">
          <TryConsole
            claimId={top.id}
            inputFormat={detail.data?.inputFormat}
            input={input}
            onInput={setInput}
            compact
          />
        </div>
      </div>
    </section>
  );
}
