"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  AddressChip,
  Amount,
  Badge,
  EmptyState,
  Skeleton,
  StatePill,
  Table,
} from "@/components/ui/basics";
import { cleanTitle, isExample } from "@/components/claim/claim-card";
import { BlockSpan } from "@/components/ui/block-countdown";
import { ChainError, PageHeader } from "@/components/ui/states";
import { TabPanel, Tabs } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { formatInt } from "@/lib/format";
import { useClaims, useTopAuthors, useTopBreakers } from "@/lib/hooks/chain";

type Tab = "standing" | "breakers" | "held" | "pots";
const TABS: Tab[] = ["standing", "breakers", "held", "pots"];

function Rank({ n }: { n: number }) {
  return (
    <span
      className={cn(
        "tnum inline-grid size-7 place-items-center rounded-full text-sm",
        n <= 3 ? "border border-gold-ink/50 font-semibold text-gold-ink" : "text-muted",
      )}
    >
      {n}
    </span>
  );
}

export function Hall() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab = (TABS.find((t) => t === sp.get("tab")) ?? "standing") as Tab;
  const authors = useTopAuthors();
  const breakers = useTopBreakers();
  const claims = useClaims("");

  const held = useMemo(
    () =>
      (claims.data ?? [])
        .filter((c) => c.state === "held")
        .sort((a, b) => b.expiry - b.openedHeight - (a.expiry - a.openedHeight))
        .slice(0, 50),
    [claims.data],
  );
  const pots = useMemo(
    () =>
      (claims.data ?? [])
        .filter((c) => c.pot + c.payout > 0)
        .sort((a, b) => b.pot + b.payout - (a.pot + a.payout))
        .slice(0, 50),
    [claims.data],
  );
  const ranked = (authors.data ?? []).filter((a) => a.standing > 0);
  const err = authors.error ?? breakers.error ?? claims.error;

  return (
    <>
      <PageHeader title="Hall">
        Who has stood behind their code the longest, and who has broken the most. Every number here
        is computed by the registry realm.
      </PageHeader>
      {err ? (
        <ChainError
          error={err}
          retry={() => void Promise.all([authors.refetch(), breakers.refetch(), claims.refetch()])}
        />
      ) : (
        <Tabs<Tab>
          label="Leaderboards"
          value={tab}
          onChange={(v) =>
            router.replace(v === "standing" ? pathname : `${pathname}?tab=${v}`, { scroll: false })
          }
          tabs={[
            { value: "standing", label: "Standing" },
            { value: "breakers", label: "Breakers" },
            { value: "held", label: "Longest held" },
            { value: "pots", label: "Biggest pots" },
          ]}
        >
          <TabPanel value="standing">
            {!authors.data ? (
              <Skeleton className="h-64 w-full" />
            ) : ranked.length === 0 ? (
              <EmptyState title="Nobody has earned Standing yet">
                Standing is earned when a claim reaches its expiry unbroken. The first Held claim
                puts its author at the top of this list.
              </EmptyState>
            ) : (
              <Table
                caption="Authors by Standing"
                head={[
                  { label: "Rank" },
                  { label: "Author" },
                  { label: "Standing", align: "right" },
                  { label: "Held", align: "right" },
                  { label: "Broken", align: "right" },
                ]}
              >
                {ranked.map((a, i) => (
                  <tr key={a.address}>
                    <td>
                      <Rank n={i + 1} />
                    </td>
                    <td>
                      <AddressChip address={a.address} />
                    </td>
                    <td className={cn("tnum text-right", i < 3 && "text-gold-ink")}>
                      {formatInt(a.standing)}
                    </td>
                    <td className="tnum text-right text-muted">{a.held}</td>
                    <td className="tnum text-right text-muted">{a.broken}</td>
                  </tr>
                ))}
              </Table>
            )}
          </TabPanel>
          <TabPanel value="breakers">
            {!breakers.data ? (
              <Skeleton className="h-64 w-full" />
            ) : breakers.data.length === 0 ? (
              <EmptyState
                title="No claim has been broken yet"
                action={
                  <Link
                    href="/claims?state=open&sort=stake"
                    className="text-sm font-medium text-ember-ink hover:underline"
                  >
                    See what is open
                  </Link>
                }
              >
                The first person to reveal a breaking input appears here.
              </EmptyState>
            ) : (
              <Table
                caption="Breakers by GNOT earned"
                head={[
                  { label: "Rank" },
                  { label: "Breaker" },
                  { label: "Claims broken", align: "right" },
                  { label: "Earned", align: "right" },
                ]}
              >
                {breakers.data.map((b, i) => (
                  <tr key={b.address}>
                    <td>
                      <Rank n={i + 1} />
                    </td>
                    <td>
                      <AddressChip address={b.address} />
                    </td>
                    <td className="tnum text-right text-muted">{b.breaks}</td>
                    <td className="text-right">
                      <Amount ugnot={b.earned} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </TabPanel>
          <TabPanel value="held">
            {!claims.data ? (
              <Skeleton className="h-64 w-full" />
            ) : held.length === 0 ? (
              <EmptyState title="No claim has been held to its expiry yet" />
            ) : (
              <Table
                caption="Longest-held claims"
                head={[
                  { label: "Rank" },
                  { label: "Claim" },
                  { label: "Held for", align: "right" },
                  { label: "Standing", align: "right" },
                  { label: "Author" },
                ]}
              >
                {held.map((c, i) => (
                  <tr key={c.id}>
                    <td>
                      <Rank n={i + 1} />
                    </td>
                    <td>
                      <Link href={`/claims/${c.id}`} className="hover:text-ember-ink">
                        {cleanTitle(c.title)}
                      </Link>
                      {isExample(c.title) && <Badge className="ml-2">Example</Badge>}
                    </td>
                    <td className="text-right">
                      <BlockSpan blocks={c.expiry - c.openedHeight} />
                    </td>
                    <td className="tnum text-right">{formatInt(c.standing)}</td>
                    <td>
                      <AddressChip address={c.author} copy={false} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </TabPanel>
          <TabPanel value="pots">
            {!claims.data ? (
              <Skeleton className="h-64 w-full" />
            ) : pots.length === 0 ? (
              <EmptyState title="Nothing has been staked yet" />
            ) : (
              <Table
                caption="Biggest pots"
                head={[
                  { label: "Rank" },
                  { label: "Claim" },
                  { label: "State" },
                  { label: "Pot", align: "right" },
                  { label: "Author" },
                ]}
              >
                {pots.map((c, i) => (
                  <tr key={c.id}>
                    <td>
                      <Rank n={i + 1} />
                    </td>
                    <td>
                      <Link href={`/claims/${c.id}`} className="hover:text-ember-ink">
                        {cleanTitle(c.title)}
                      </Link>
                      {isExample(c.title) && <Badge className="ml-2">Example</Badge>}
                    </td>
                    <td>
                      <StatePill state={c.state} />
                    </td>
                    <td className="text-right">
                      <Amount ugnot={c.pot + c.payout} />
                    </td>
                    <td>
                      <AddressChip address={c.author} copy={false} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </TabPanel>
        </Tabs>
      )}
    </>
  );
}
