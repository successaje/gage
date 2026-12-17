"use client";

import Link from "next/link";
import { useState } from "react";
import { ClaimCard } from "@/components/claim/claim-card";
import {
  Amount,
  Avatar,
  CopyButton,
  EmptyState,
  Skeleton,
  Stat,
  StatePill,
  Table,
} from "@/components/ui/basics";
import { buttonClass } from "@/components/ui/button-class";
import { ChainError } from "@/components/ui/states";
import { TabPanel, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { formatInt, isAddress } from "@/lib/format";
import { useProfile } from "@/lib/hooks/chain";
import { useWallet } from "@/lib/hooks/wallet";

type Tab = "claims" | "breaks" | "backing";

export function Profile({ address }: { address: string }) {
  const me = useWallet().address === address;
  const valid = isAddress(address);
  const q = useProfile(valid ? address : null);
  const [tab, setTab] = useState<Tab>("claims");

  if (!valid) {
    return (
      <EmptyState
        title="That is not a Gno address"
        action={
          <Link href="/hall" className={buttonClass("secondary")}>
            See the Hall
          </Link>
        }
      >
        Addresses start with g1 and are 40 characters long.
      </EmptyState>
    );
  }
  if (q.isError) return <ChainError error={q.error} retry={() => q.refetch()} />;
  const p = q.data;
  // Unstaked claims are only shown to their author: anyone can name anyone as
  // the author of a claim, but only the author can open it.
  const claims = p?.claims.filter((c) => c.state !== "pending" || me) ?? [];
  const sponsored = p?.backed.filter((b) => !b.own) ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar address={address} size={56} />
        <div className="min-w-0">
          <h1 className="tnum flex items-center gap-1 break-all text-lg font-medium sm:text-xl">
            {address}
            <CopyButton text={address} label="Copy address" />
          </h1>
          <p className="text-sm text-muted">
            {me ? "This is you." : "Author, breaker and backer record on Gage."}
          </p>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-6 rounded-lg border border-border bg-surface-1 p-6 sm:grid-cols-4">
        <Stat label="Standing">
          {p ? (
            <Tooltip content="Sum over Held claims of GNOT at stake multiplied by the blocks it stayed at stake.">
              <span tabIndex={0} className="tnum text-gold-ink">
                {formatInt(p.standing)}
              </span>
            </Tooltip>
          ) : (
            <Skeleton className="h-7 w-20" />
          )}
        </Stat>
        <Stat label="Claims held">
          {p ? <span className="tnum">{p.held}</span> : <Skeleton className="h-7 w-10" />}
        </Stat>
        <Stat label="Claims broken">
          {p ? <span className="tnum">{p.broken}</span> : <Skeleton className="h-7 w-10" />}
        </Stat>
        <Stat label="Earned by breaking">
          {p ? <Amount ugnot={p.earned} /> : <Skeleton className="h-7 w-24" />}
        </Stat>
      </dl>

      <Tabs<Tab>
        className="mt-10"
        label="Profile sections"
        value={tab}
        onChange={(v) => setTab(v)}
        tabs={[
          { value: "claims", label: "Claims thrown", count: claims.length },
          { value: "breaks", label: "Breaks", count: p?.breaks.length },
          { value: "backing", label: "Backing", count: sponsored.length },
        ]}
      >
        <TabPanel value="claims">
          {!p ? (
            <Skeleton className="h-48 w-full" />
          ) : claims.length === 0 ? (
            <EmptyState
              title={me ? "You have not thrown down a gage yet" : "No claims from this address"}
              action={
                me ? (
                  <Link href="/new" className={buttonClass("primary")}>
                    Throw down a gage
                  </Link>
                ) : undefined
              }
            >
              Claims an address stands behind are listed here with their outcome.
            </EmptyState>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {claims.map((c) => (
                <ClaimCard key={c.id} claim={c} />
              ))}
            </div>
          )}
        </TabPanel>
        <TabPanel value="breaks">
          {!p ? (
            <Skeleton className="h-48 w-full" />
          ) : p.breaks.length === 0 ? (
            <EmptyState
              title={me ? "You have not broken a claim yet" : "No breaks from this address"}
              action={
                me ? (
                  <Link href="/claims?state=open&sort=stake" className={buttonClass("primary")}>
                    Find something to break
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <Table
              caption="Claims broken"
              head={[
                { label: "Claim" },
                { label: "Block", align: "right" },
                { label: "Paid", align: "right" },
              ]}
            >
              {p.breaks.map((b) => (
                <tr key={b.claim}>
                  <td>
                    <Link href={`/claims/${b.claim}`} className="hover:text-ember-ink">
                      {b.title.replace(/^example:\s*/i, "")}
                    </Link>
                  </td>
                  <td className="tnum text-right text-muted">{formatInt(b.height)}</td>
                  <td className="text-right">
                    <Amount ugnot={b.amount} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </TabPanel>
        <TabPanel value="backing">
          {!p ? (
            <Skeleton className="h-48 w-full" />
          ) : sponsored.length === 0 ? (
            <EmptyState
              title={
                me
                  ? "You are not backing anyone else's claim"
                  : "This address backs no one else's claims"
              }
            >
              Adding to the pot of a claim you depend on is listed here. Stakes behind one&apos;s
              own claims are under Claims thrown.
            </EmptyState>
          ) : (
            <Table
              caption="Claims backed"
              head={[{ label: "Claim" }, { label: "State" }, { label: "Staked", align: "right" }]}
            >
              {sponsored.map((b) => (
                <tr key={b.claim}>
                  <td>
                    <Link href={`/claims/${b.claim}`} className="hover:text-ember-ink">
                      {b.title.replace(/^example:\s*/i, "")}
                    </Link>
                  </td>
                  <td>
                    <StatePill state={b.state} />
                  </td>
                  <td className="text-right">
                    <Amount ugnot={b.amount} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </TabPanel>
      </Tabs>
    </>
  );
}
