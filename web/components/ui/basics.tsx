"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { cn } from "@/lib/cn";
import { addressHues, formatGnot, formatUgnot, shortAddress } from "@/lib/format";
import type { ClaimState } from "@/lib/gno/registry";
import { Tooltip } from "./tooltip";

// ---- Card ----

export function Card({
  className,
  staked,
  ...p
}: React.HTMLAttributes<HTMLDivElement> & { staked?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface-1",
        staked ? "staked" : "shadow-card",
        className,
      )}
      {...p}
    />
  );
}

// ---- StatePill ----

const pill: Record<ClaimState, { label: string; cls: string }> = {
  pending: { label: "Not staked", cls: "text-muted border-border-strong" },
  open: { label: "Open", cls: "text-ember-ink border-ember-ink/40" },
  expiring: { label: "Expiring", cls: "text-expiring-ink border-expiring-ink/40" },
  broken: { label: "Broken", cls: "text-broken-ink border-broken-ink/40" },
  held: { label: "Held", cls: "text-held-ink border-held-ink/40" },
};

export function StatePill({ state, className }: { state: ClaimState; className?: string }) {
  const s = pill[state];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
        s.cls,
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-sm border border-border-strong px-1.5 text-[0.6875rem] font-medium uppercase tracking-wide text-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

// ---- AmountDisplay ----

/** GNOT with sensible precision; the exact ugnot is in the tooltip. */
export function Amount({
  ugnot,
  className,
  unit = true,
}: {
  ugnot: number | bigint;
  className?: string;
  unit?: boolean;
}) {
  return (
    <Tooltip content={formatUgnot(ugnot)}>
      <span className={cn("tnum whitespace-nowrap", className)} tabIndex={0}>
        {formatGnot(ugnot)}
        {unit && <span className="ml-1 text-[0.8em] text-muted">GNOT</span>}
      </span>
    </Tooltip>
  );
}

// ---- Stat ----

export function Stat({
  label,
  children,
  hint,
  className,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-medium">{children}</dd>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

// ---- Avatar + AddressChip ----

export function Avatar({ address, size = 20 }: { address: string; size?: number }) {
  const [a, b] = addressHues(address);
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(from ${a}deg, hsl(${a} 70% 55%), hsl(${b} 65% 45%), hsl(${a} 70% 55%))`,
      }}
    />
  );
}

export function CopyButton({
  text,
  label = "Copy",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={done ? "Copied" : label}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text pointer-coarse:size-11",
        className,
      )}
    >
      {done ? (
        <Check size={14} className="text-held-ink" aria-hidden="true" />
      ) : (
        <Copy size={14} aria-hidden="true" />
      )}
    </button>
  );
}

export function AddressChip({
  address,
  link = true,
  copy = true,
  className,
}: {
  address: string;
  link?: boolean;
  copy?: boolean;
  className?: string;
}) {
  if (!address) return <span className="text-muted">–</span>;
  const inner = (
    <>
      <Avatar address={address} size={18} />
      <span className="tnum text-sm">{shortAddress(address)}</span>
    </>
  );
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {link ? (
        <Link
          href={`/u/${address}`}
          title={address}
          className="inline-flex items-center gap-2 rounded hover:text-ember-ink"
        >
          {inner}
        </Link>
      ) : (
        <span title={address} className="inline-flex items-center gap-2">
          {inner}
        </span>
      )}
      {copy && <CopyButton text={address} label="Copy address" />}
    </span>
  );
}

// ---- Skeleton / EmptyState / ErrorState ----

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-lg border border-dashed border-border-strong px-6 py-14 text-center",
        className,
      )}
    >
      {icon && <div className="mb-4 text-muted">{icon}</div>}
      <h3 className="text-lg font-medium">{title}</h3>
      {children && <p className="mt-1.5 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ---- Table ----

export function Table({
  head,
  children,
  className,
  caption,
}: {
  head: { label: string; align?: "right" }[];
  children: React.ReactNode;
  className?: string;
  caption: string;
}) {
  return (
    <div className={cn("overflow-x-auto rounded-lg border border-border", className)}>
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-surface-1 text-left text-xs uppercase tracking-wide text-muted">
            {head.map((h) => (
              <th
                key={h.label}
                scope="col"
                className={cn("px-4 py-2.5 font-medium", h.align === "right" && "text-right")}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:last-child]:border-0 [&>tr]:border-b [&>tr]:border-border [&_td]:px-4 [&_td]:py-3">
          {children}
        </tbody>
      </table>
    </div>
  );
}

// ---- Pagination ----

export function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange(p: number): void;
}) {
  if (pages <= 1) return null;
  const btn =
    "grid size-9 place-items-center rounded-md border border-border-strong text-muted hover:text-text disabled:opacity-40 pointer-coarse:size-11";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pt-6">
      <button
        className={btn}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <span className="tnum text-sm text-muted" aria-live="polite">
        Page {page} of {pages}
      </span>
      <button
        className={btn}
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}

// ---- Timeline ----

export function Timeline({ children }: { children: React.ReactNode }) {
  return <ol className="relative ml-2 space-y-5 border-l border-border pl-6">{children}</ol>;
}

export function TimelineItem({
  tone = "muted",
  title,
  meta,
  children,
}: {
  tone?: "muted" | "ember" | "held" | "broken";
  title: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const dot = {
    muted: "bg-border-strong",
    ember: "bg-ember",
    held: "bg-held",
    broken: "bg-broken",
  }[tone];
  return (
    <li className="relative">
      <span
        className={cn(
          "absolute -left-[1.8125rem] top-1.5 size-2.5 rounded-full ring-4 ring-bg",
          dot,
        )}
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <div className="text-sm">{title}</div>
        {meta && <div className="tnum text-xs text-muted">{meta}</div>}
      </div>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </li>
  );
}
