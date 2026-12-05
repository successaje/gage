"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as D from "@radix-ui/react-dialog";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { isAddress } from "@/lib/format";
import { useClaims } from "@/lib/hooks/chain";

const PAGES = [
  { label: "Explore claims", href: "/claims" },
  { label: "Throw down a gage", href: "/new" },
  { label: "Hall", href: "/hall" },
  { label: "Activity", href: "/activity" },
  { label: "Docs", href: "/docs" },
  { label: "Writing a good claim", href: "/docs/writing-claims" },
  { label: "Breaking claims", href: "/docs/breaking-claims" },
  { label: "Security model", href: "/docs/security" },
  { label: "Your breaks", href: "/me/breaks" },
  { label: "Settings", href: "/settings" },
];

interface Item {
  label: string;
  hint: string;
  href: string;
}

/** ⌘K: jump to a claim, an address or a page. */
export function CommandMenu({
  open,
  onOpenChange: change,
}: {
  open: boolean;
  onOpenChange(o: boolean): void;
}) {
  const router = useRouter();
  const claims = useClaims("");
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  // Every opening starts from an empty query.
  const onOpenChange = useCallback(
    (o: boolean) => {
      if (o) {
        setQ("");
        setActive(0);
      }
      change(o);
    },
    [change],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase();
    const out: Item[] = [];
    if (isAddress(q.trim())) out.push({ label: q.trim(), hint: "Profile", href: `/u/${q.trim()}` });
    if (/^#?\d+$/.test(t)) {
      const id = t.replace("#", "");
      out.push({ label: `Claim #${id}`, hint: "Claim", href: `/claims/${id}` });
    }
    for (const c of claims.data ?? []) {
      if (!t || c.title.toLowerCase().includes(t) || c.target.toLowerCase().includes(t)) {
        out.push({ label: c.title, hint: `Claim #${c.id}`, href: `/claims/${c.id}` });
      }
    }
    for (const p of PAGES) {
      if (!t || p.label.toLowerCase().includes(t)) out.push({ ...p, hint: "Page" });
    }
    return out.slice(0, 12);
  }, [q, claims.data]);

  const go = (item: Item | undefined) => {
    if (!item) return;
    onOpenChange(false);
    router.push(item.href);
  };

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[var(--scrim)] data-[state=open]:animate-[fade-in_120ms_ease-out]" />
        <D.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[14vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border-strong bg-surface-1 shadow-card data-[state=open]:animate-[rise-in_160ms_var(--ease-out)]"
        >
          <D.Title className="sr-only">Search Gage</D.Title>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search size={16} className="text-muted" aria-hidden="true" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(items.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(items[active]);
                }
              }}
              role="combobox"
              aria-expanded="true"
              aria-controls="command-list"
              aria-activedescendant={items[active] ? `command-${active}` : undefined}
              aria-label="Search claims, addresses and pages"
              placeholder="Search claims, paste an address, or jump to a page"
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </div>
          <ul
            ref={listRef}
            id="command-list"
            role="listbox"
            className="max-h-80 overflow-y-auto p-1.5"
          >
            {items.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted">
                Nothing matches. Try a claim title, a claim number or a g1… address.
              </li>
            )}
            {items.map((it, i) => (
              <li
                key={it.href + it.label}
                id={`command-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(it)}
                className={cn(
                  "flex h-10 cursor-default items-center justify-between gap-4 rounded-sm px-3 text-sm",
                  i === active && "bg-surface-2",
                )}
              >
                <span className="truncate">{it.label}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                  {it.hint}
                  {i === active && <CornerDownLeft size={12} aria-hidden="true" />}
                </span>
              </li>
            ))}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
