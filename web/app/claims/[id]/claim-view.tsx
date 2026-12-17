"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { cleanTitle, isExample } from "@/components/claim/claim-card";
import { ClaimHero, CountUp, type HeroEffect } from "@/components/claim/hero";
import { BackPanel, BadgeSnippet, BreakPanel, LifecyclePanel } from "@/components/claim/panels";
import { Signals, sourceSignals } from "@/components/claim/signals";
import {
  AddressChip,
  Amount,
  Badge,
  EmptyState,
  Skeleton,
  StatePill,
  Table,
  Timeline,
  TimelineItem,
} from "@/components/ui/basics";
import { BlockCountdown } from "@/components/ui/block-countdown";
import { CodeViewer } from "@/components/ui/code-viewer";
import { ChainError } from "@/components/ui/states";
import { TabPanel, Tabs } from "@/components/ui/tabs";
import { formatGnot, formatInt, shortAddress, timeAgo } from "@/lib/format";
import { gnowebUrl } from "@/lib/gno/networks";
import type { Activity, Claim } from "@/lib/gno/registry";
import { useClaim, useClaimActivity, useCommits, useSource } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";
import { useWallet } from "@/lib/hooks/wallet";

type Tab = "property" | "source" | "target" | "attempts" | "backers";

export function ClaimView({ id, initial }: { id: number; initial: Claim | null }) {
  const net = useNetwork();
  const { address } = useWallet();
  const q = useClaim(id, initial);
  const [tab, setTab] = useState<Tab>("property");
  const [effect, setEffect] = useState<HeroEffect>(null);
  const [won, setWon] = useState<number | null>(null);

  // If the claim changes state while someone is watching, play the moment.
  const state = q.data?.state;
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (seen && state === "broken") setEffect("break");
    else if (seen && state === "held") setEffect("held");
    else if (seen === "pending" && state) setEffect("seal");
  }

  if (!Number.isInteger(id) || id <= 0) return <NotFound />;
  if (q.isError) {
    if (/no such claim/i.test(String((q.error as Error).message))) return <NotFound />;
    return <ChainError error={q.error} retry={() => q.refetch()} />;
  }
  if (!q.data) return <ClaimSkeleton />;
  const c = q.data;
  const live = c.state === "open" || c.state === "expiring";

  return (
    <>
      <Link
        href="/claims"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
      >
        <ArrowLeft size={14} aria-hidden="true" /> All claims
      </Link>

      <ClaimHero
        effect={effect}
        onEffectEnd={() => setEffect(null)}
        staked={live}
        broken={c.state === "broken"}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatePill state={c.state} />
          {isExample(c.title) && <Badge>Example</Badge>}
          <span className="tnum text-xs text-muted">Claim #{c.id}</span>
        </div>
        <h1 className="display mt-4 max-w-3xl text-2xl sm:text-3xl">{cleanTitle(c.title)}</h1>

        <div className="mt-7 grid grid-cols-1 gap-x-12 gap-y-6 sm:grid-cols-[auto_1fr]">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              {c.state === "broken"
                ? "Paid to the breaker"
                : c.state === "held"
                  ? "Returned to backers"
                  : "At stake"}
            </p>
            <p className="mt-1 text-4xl font-medium sm:text-5xl">
              <CountUp
                ugnot={
                  c.state === "broken"
                    ? c.payout
                    : c.state === "held"
                      ? c.backerList.reduce((s, b) => s + b.amount, 0)
                      : c.pot
                }
                play={effect === "seal" || effect === "break"}
              />
              <span className="ml-2 text-lg text-muted">GNOT</span>
            </p>
          </div>
          <dl className="grid grid-cols-1 gap-x-10 gap-y-4 self-end text-sm sm:grid-cols-2 lg:grid-cols-3">
            {live && (
              <div className="sm:col-span-2 lg:col-span-1">
                <dt className="text-xs uppercase tracking-wide text-muted">Expires</dt>
                <dd className="mt-1.5">
                  {c.height < c.expiry ? (
                    <BlockCountdown
                      from={c.openedHeight}
                      to={c.expiry}
                      height={c.height}
                      tone={c.state === "expiring" ? "expiring" : "ember"}
                    />
                  ) : (
                    <span className="text-expiring-ink">
                      Expired at block {formatInt(c.expiry)}
                    </span>
                  )}
                </dd>
              </div>
            )}
            {c.state === "broken" && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Broken by</dt>
                <dd className="mt-1.5">
                  <AddressChip address={c.brokenBy} />
                </dd>
              </div>
            )}
            {c.state === "held" && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Standing earned</dt>
                <dd className="tnum mt-1.5 text-held-ink">{formatInt(c.standing)}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Author</dt>
              <dd className="mt-1.5">
                <AddressChip address={c.author} />
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wide text-muted">Code under test</dt>
              <dd className="mt-1.5">
                <a
                  href={gnowebUrl(net, c.target)}
                  target="_blank"
                  rel="noreferrer"
                  className="tnum inline-flex max-w-full items-center gap-1.5 hover:text-ember-ink"
                >
                  <span className="truncate">{c.target}</span>
                  <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                </a>
              </dd>
            </div>
          </dl>
        </div>

        {won !== null && (
          <p role="status" className="mt-6 rounded-md border border-held-ink/40 px-4 py-3 text-sm">
            You broke this claim. <strong className="tnum">{formatGnot(won)} GNOT</strong> was sent
            to {address ? shortAddress(address) : "your account"} in the reveal transaction.
          </p>
        )}
      </ClaimHero>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <Tabs<Tab>
            label="Claim details"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "property", label: "Property" },
              { value: "source", label: "Source" },
              { value: "target", label: "Target" },
              { value: "attempts", label: "Attempts", count: c.commits },
              { value: "backers", label: "Backers", count: c.backers },
            ]}
          >
            <TabPanel value="property">
              <PropertyTab claim={c} onReadSource={() => setTab("source")} />
            </TabPanel>
            <TabPanel value="source">
              <SourceTab claim={c} />
            </TabPanel>
            <TabPanel value="target">
              <TargetTab claim={c} />
            </TabPanel>
            <TabPanel value="attempts">
              <AttemptsTab claim={c} />
            </TabPanel>
            <TabPanel value="backers">
              <BackersTab claim={c} />
            </TabPanel>
          </Tabs>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <LifecyclePanel
            claim={c}
            onStaked={() => setEffect("seal")}
            onHeld={() => setEffect("held")}
          />
          {c.state !== "pending" && (
            <BreakPanel
              claim={c}
              onBroke={(payout) => {
                setWon(payout);
                setEffect("break");
              }}
            />
          )}
          <BackPanel claim={c} onStaked={() => setEffect("seal")} />
          {c.state !== "pending" && (
            <section
              aria-labelledby="badge-h"
              className="rounded-lg border border-border bg-surface-1 p-5"
            >
              <h2 id="badge-h" className="text-base font-semibold">
                Badge
              </h2>
              <p className="mb-4 mt-1 text-sm text-muted">
                Show this claim in the package&apos;s README.
              </p>
              <BadgeSnippet id={c.id} compact />
              <Link
                href={`/badge/${c.id}`}
                className="mt-3 inline-block text-sm text-ember-ink hover:underline"
              >
                More formats
              </Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function PropertyTab({ claim: c, onReadSource }: { claim: Claim; onReadSource(): void }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted">The property</h2>
        <p className="mt-2 max-w-prose text-lg">{c.property}</p>
      </div>
      <div>
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted">
          What would break this?
        </h2>
        <p className="mt-2 max-w-prose">{c.whatBreaks}</p>
        <p className="mt-1 text-xs text-muted">
          Written by the author. It is a hint, not the rule.
        </p>
      </div>
      {c.inputFormat && (
        <div>
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted">Input format</h2>
          <p className="mt-2 max-w-prose">{c.inputFormat}</p>
        </div>
      )}
      {c.state === "broken" && (
        <div className="rounded-lg border border-broken-ink/40 p-5">
          <h2 className="font-semibold text-broken-ink">
            Broken at block {formatInt(c.brokenHeight)}
          </h2>
          <p className="mt-2 text-sm text-muted">The input that broke it:</p>
          <pre
            className="tnum mt-2 overflow-x-auto rounded-md border border-border bg-bg p-3 text-sm"
            tabIndex={0}
          >
            {c.brokenInput === "" ? "(empty input)" : c.brokenInput}
          </pre>
          <p className="mt-3 text-sm">
            <span className="text-muted">Reason: </span>
            {c.brokenReason}
          </p>
        </div>
      )}
      <p className="max-w-prose rounded-md border border-border bg-surface-1 p-4 text-sm text-muted">
        These words describe the claim. The claim itself is its source code: that is what the chain
        runs, and it is the only thing that decides who gets paid.{" "}
        <button
          type="button"
          onClick={onReadSource}
          className="font-medium text-ember-ink hover:underline"
        >
          Read the source
        </button>
      </p>
    </div>
  );
}

function SourceTab({ claim: c }: { claim: Claim }) {
  const net = useNetwork();
  const src = useSource(c.path);
  const signals = useMemo(
    () => (src.data ? sourceSignals(src.data, net.registry, c.panicsPass) : []),
    [src.data, net.registry, c.panicsPass],
  );
  if (src.isError) return <ChainError error={src.error} retry={() => src.refetch()} />;
  if (!src.data) return <Skeleton className="h-96 w-full" />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-held-ink/30 bg-surface-1 px-4 py-3">
        <p className="flex items-center gap-2 text-sm">
          <ShieldCheck size={16} className="shrink-0 text-held-ink" aria-hidden="true" />
          <span>
            Fetched from the chain just now: <span className="tnum">{c.path}</span>. This is the
            code the registry runs.
          </span>
        </p>
        <a
          href={gnowebUrl(net, c.path, "$source")}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-ember-ink hover:underline"
        >
          View on gnoweb <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
      <div>
        <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-muted">
          Things to notice
        </h2>
        <Signals signals={signals} />
      </div>
      {src.data.map((f) => (
        <CodeViewer key={f.name} code={f.body} filename={f.name} />
      ))}
    </div>
  );
}

function TargetTab({ claim: c }: { claim: Claim }) {
  const net = useNetwork();
  const src = useSource(c.target);
  if (src.isError) {
    return (
      <EmptyState title="The target's source is not on this chain">
        The author says this claim tests <span className="tnum">{c.target}</span>, but no package
        with that path could be read from {net.name}. Check the imports in the claim&apos;s source
        to see what it really tests.
      </EmptyState>
    );
  }
  if (!src.data) return <Skeleton className="h-96 w-full" />;
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        The code this claim is about, read from <span className="tnum">{c.target}</span>. Deployed
        packages cannot change, so this is the code the claim will always test.
      </p>
      {src.data.map((f) => (
        <CodeViewer key={f.name} code={f.body} filename={f.name} />
      ))}
    </div>
  );
}

const activityText: Record<Activity["kind"], string> = {
  register: "registered the claim",
  stake: "opened the claim with",
  topup: "backed the claim with",
  extend: "extended the expiry",
  commit: "committed to an input",
  attempt: "revealed an input; the claim held",
  break: "broke the claim and was paid",
  held: "settled the claim as Held; returned",
  withdraw: "was refunded",
};

function AttemptsTab({ claim: c }: { claim: Claim }) {
  const act = useClaimActivity(c.id);
  const commits = useCommits(c.id);
  if (act.isError) return <ChainError error={act.error} retry={() => act.refetch()} />;
  if (!act.data) return <Skeleton className="h-64 w-full" />;
  const pending = commits.data?.items.filter((x) => x.status === "pending").length ?? 0;
  return (
    <div className="space-y-6">
      <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
        <div>
          <dt className="text-muted">Commits</dt>
          <dd className="tnum text-lg">{c.commits}</dd>
        </div>
        <div>
          <dt className="text-muted">Failed reveals</dt>
          <dd className="tnum text-lg">{c.failedTries}</dd>
        </div>
        <div>
          <dt className="text-muted">Waiting to reveal</dt>
          <dd className="tnum text-lg">{pending}</dd>
        </div>
      </dl>
      {act.data.length === 0 ? (
        <EmptyState title="Nothing has happened yet" />
      ) : (
        <Timeline>
          {act.data.map((a) => (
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
                <span className="inline-flex flex-wrap items-center gap-x-1.5">
                  <AddressChip address={a.actor} copy={false} /> {activityText[a.kind]}
                  {a.amount > 0 && <Amount ugnot={a.amount} />}
                </span>
              }
              meta={`block ${formatInt(a.height)} · ${timeAgo(a.time)}`}
            >
              {a.kind === "break" || a.kind === "extend" ? a.note : null}
            </TimelineItem>
          ))}
        </Timeline>
      )}
    </div>
  );
}

function BackersTab({ claim: c }: { claim: Claim }) {
  const total = c.backerList.reduce((s, b) => s + b.amount, 0);
  if (c.backerList.length === 0)
    return <EmptyState title="No backers yet">Nobody has staked behind this claim.</EmptyState>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {c.state === "broken"
          ? "These stakes were lost to the breaker."
          : c.state === "held"
            ? "These stakes were returned in full."
            : "If the claim holds, each backer gets back exactly this amount. If it breaks, all of it goes to the breaker."}
      </p>
      <Table
        caption="Backers"
        head={[
          { label: "Backer" },
          { label: "Role" },
          { label: "Staked", align: "right" },
          { label: "Share", align: "right" },
        ]}
      >
        {c.backerList.map((b) => (
          <tr key={b.address}>
            <td>
              <AddressChip address={b.address} />
            </td>
            <td className="text-muted">{b.address === c.author ? "Author" : "Sponsor"}</td>
            <td className="text-right">
              <Amount ugnot={b.amount} />
            </td>
            <td className="tnum text-right text-muted">
              {total ? ((b.amount / total) * 100).toFixed(1) : "0"}%
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

function ClaimSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading claim">
      <Skeleton className="h-64 w-full rounded-lg" />
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-80 w-full rounded-lg" />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <EmptyState
      title="There is no claim with that number"
      action={
        <Link href="/claims" className="text-sm font-medium text-ember-ink hover:underline">
          Browse all claims
        </Link>
      }
    >
      It may be on another network. Check the network in the header.
    </EmptyState>
  );
}
