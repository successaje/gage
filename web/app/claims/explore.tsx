"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { LayoutGrid, List, Search } from "lucide-react";
import { ClaimCard, ClaimCardSkeleton, ClaimRow } from "@/components/claim/claim-card";
import { EmptyState, Pagination, Table } from "@/components/ui/basics";
import { buttonClass } from "@/components/ui/button-class";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ChainError, PageHeader } from "@/components/ui/states";
import { GageIcon } from "@/components/brand/icons";
import { cn } from "@/lib/cn";
import type { ClaimSummary } from "@/lib/gno/registry";
import { useClaims } from "@/lib/hooks/chain";

const STATES = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "expiring", label: "Expiring" },
  { value: "broken", label: "Broken" },
  { value: "held", label: "Held" },
] as const;
type StateFilter = (typeof STATES)[number]["value"];

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "stake", label: "Largest stake" },
  { value: "expiry", label: "Expiring soonest" },
  { value: "attempts", label: "Most attempted" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

const PER_PAGE = 12;

const money = (c: ClaimSummary) => c.pot + c.payout;

export function Explore() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const claims = useClaims("");

  // All filter state lives in the URL, so a view can be shared or bookmarked.
  const state = (STATES.find((s) => s.value === sp.get("state"))?.value ?? "all") as StateFilter;
  const sort = (SORTS.find((s) => s.value === sp.get("sort"))?.value ?? "newest") as Sort;
  const q = sp.get("q") ?? "";
  const view = sp.get("view") === "list" ? "list" : "grid";
  const page = Math.max(1, Number(sp.get("page")) || 1);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    if (!("page" in patch)) next.delete("page");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0, open: 0, expiring: 0, broken: 0, held: 0 };
    for (const x of claims.data ?? []) {
      c.all = (c.all ?? 0) + 1;
      if (x.state === "expiring") c.open = (c.open ?? 0) + 1;
      c[x.state] = (c[x.state] ?? 0) + 1;
    }
    return c;
  }, [claims.data]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (claims.data ?? []).filter((c) => {
      if (state === "open" && c.state !== "open" && c.state !== "expiring") return false;
      if (state !== "all" && state !== "open" && c.state !== state) return false;
      if (!t) return true;
      return (
        c.title.toLowerCase().includes(t) ||
        c.target.toLowerCase().includes(t) ||
        c.author.toLowerCase().includes(t) ||
        c.path.toLowerCase().includes(t)
      );
    });
    const live = (c: ClaimSummary) => (c.state === "open" || c.state === "expiring" ? 0 : 1);
    switch (sort) {
      case "stake":
        return list.sort((a, b) => money(b) - money(a));
      case "expiry":
        return list.sort((a, b) => live(a) - live(b) || a.expiry - b.expiry);
      case "attempts":
        return list.sort((a, b) => b.commits - a.commits);
      default:
        return list.sort((a, b) => b.id - a.id);
    }
  }, [claims.data, q, state, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const shown = filtered.slice(
    (Math.min(page, pages) - 1) * PER_PAGE,
    Math.min(page, pages) * PER_PAGE,
  );

  return (
    <>
      <PageHeader
        title="Explore claims"
        actions={
          <Link href="/new" className={buttonClass("primary")}>
            Throw down a gage
          </Link>
        }
      >
        Every claim with GNOT behind it, now or in the past. Open claims can be broken for their
        pot.
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filter by state" className="flex flex-wrap gap-1.5">
          {STATES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={state === s.value}
              onClick={() => set({ state: s.value === "all" ? null : s.value })}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors pointer-coarse:h-11",
                state === s.value
                  ? "border-ember bg-ember text-on-accent"
                  : "border-border-strong text-muted hover:text-text",
              )}
            >
              {s.label}
              <span className="tnum text-xs opacity-80">
                {claims.data ? (counts[s.value] ?? 0) : ""}
              </span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search by title, target package or author"
            placeholder="Title, package or author"
            defaultValue={q}
            onChange={(e) => set({ q: e.target.value })}
            className="pl-9"
          />
        </div>
        <Select
          label="Sort claims"
          value={sort}
          onChange={(v) => set({ sort: v === "newest" ? null : v })}
          options={[...SORTS]}
          className="w-full sm:w-48"
        />
        <div
          role="group"
          aria-label="View"
          className="hidden rounded-md border border-border-strong p-0.5 sm:flex"
        >
          {(
            [
              ["grid", LayoutGrid, "Card view"],
              ["list", List, "List view"],
            ] as const
          ).map(([v, Icon, label]) => (
            <button
              key={v}
              type="button"
              aria-label={label}
              aria-pressed={view === v}
              onClick={() => set({ view: v === "grid" ? null : v, page: String(page) })}
              className={cn(
                "grid size-8 place-items-center rounded-sm",
                view === v ? "bg-surface-2 text-text" : "text-muted hover:text-text",
              )}
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        {claims.isError ? (
          <ChainError error={claims.error} retry={() => claims.refetch()} />
        ) : claims.isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <ClaimCardSkeleton key={i} />
            ))}
          </div>
        ) : (claims.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<GageIcon size={32} />}
            title="No gage has been thrown down yet"
            action={
              <Link href="/new" className={buttonClass("primary")}>
                Throw down the first
              </Link>
            }
          >
            Claims appear here once their author stakes GNOT behind them.
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState
            title="No claims match"
            action={
              <button className={buttonClass("secondary")} onClick={() => router.replace(pathname)}>
                Clear filters
              </button>
            }
          >
            Nothing matches this state and search together.
          </EmptyState>
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => (
              <ClaimCard key={c.id} claim={c} />
            ))}
          </div>
        ) : (
          <Table
            caption="Claims"
            head={[
              { label: "#" },
              { label: "Claim" },
              { label: "State" },
              { label: "GNOT", align: "right" },
              { label: "Expires in", align: "right" },
              { label: "Attempts", align: "right" },
              { label: "Author" },
            ]}
          >
            {shown.map((c) => (
              <ClaimRow key={c.id} claim={c} />
            ))}
          </Table>
        )}
        <Pagination
          page={Math.min(page, pages)}
          pages={pages}
          onChange={(p) => set({ page: String(p) })}
        />
      </div>
    </>
  );
}
