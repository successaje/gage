"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cleanTitle, isExample } from "@/components/claim/claim-card";
import { TryConsole } from "@/components/claim/try-console";
import { Amount, AddressChip, Badge, Skeleton, StatePill } from "@/components/ui/basics";
import { BlockSpan } from "@/components/ui/block-countdown";
import { formatInt } from "@/lib/format";
import { NotDeployedError } from "@/lib/gno/registry";
import { useClaim, useClaims, useStats } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";

/** Four numbers read from the chain. Widths are reserved so nothing shifts. */
export function LiveStrip() {
  const net = useNetwork();
  const stats = useStats();
  const s = stats.data;
  const cell = "min-w-[8rem]";
  const num = "mt-1 block min-h-9 text-2xl font-medium";

  if (stats.isError) {
    return (
      <p className="mt-14 border-t border-border pt-6 text-sm text-muted">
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
    <div className="mt-14 border-t border-border pt-6">
      <dl className="flex flex-wrap gap-x-12 gap-y-6">
        <div className={cell}>
          <dt className="text-xs uppercase tracking-wide text-muted">GNOT at stake</dt>
          <dd className={num}>
            {s ? <Amount ugnot={s.locked} unit={false} /> : <Skeleton className="h-8 w-24" />}
          </dd>
        </div>
        <div className={cell}>
          <dt className="text-xs uppercase tracking-wide text-muted">Open claims</dt>
          <dd className={num + " tnum"}>
            {s ? formatInt(s.open) : <Skeleton className="h-8 w-12" />}
          </dd>
        </div>
        <div className={cell}>
          <dt className="text-xs uppercase tracking-wide text-muted">Claims broken</dt>
          <dd className={num + " tnum"}>
            {s ? formatInt(s.broken) : <Skeleton className="h-8 w-12" />}
          </dd>
        </div>
        <div className={cell}>
          <dt className="text-xs uppercase tracking-wide text-muted">Claims held</dt>
          <dd className={num + " tnum"}>
            {s ? formatInt(s.held) : <Skeleton className="h-8 w-12" />}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-muted">
        {empty
          ? `Nothing is at stake on ${net.name} yet. The first gage has not been thrown down.`
          : `Read from ${net.name} (${net.chainId}) just now.`}
      </p>
    </div>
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
        <Skeleton className="h-72 w-full rounded-lg" />
      </section>
    );
  }
  if (!top) {
    return (
      <section
        aria-labelledby="featured"
        className="rounded-lg border border-dashed border-border-strong p-10 text-center"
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
      <h2 id="featured" className="display text-3xl">
        Try one right now
      </h2>
      <p className="mt-2 text-muted">
        This is the open claim with the most at stake. The console below queries the chain directly.
      </p>
      <div className="staked mt-8 grid gap-8 rounded-lg border border-border bg-surface-1 p-6 lg:grid-cols-2 lg:p-8">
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
        <div className="rounded-md border border-border bg-bg p-4">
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
