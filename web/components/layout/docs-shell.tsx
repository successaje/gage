"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { DocPage } from "@/lib/docs";

export function DocsShell({ pages, children }: { pages: DocPage[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const idx = pages.findIndex((p) => p.href === pathname);
  const page = pages[idx];
  const groups = [...new Set(pages.map((p) => p.group))];

  // Search page titles, descriptions and section headings.
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return null;
    const out: { href: string; label: string; where: string }[] = [];
    for (const p of pages) {
      if (p.title.toLowerCase().includes(t) || p.description.toLowerCase().includes(t)) {
        out.push({ href: p.href, label: p.title, where: p.description });
      }
      for (const h of p.headings) {
        if (h.text.toLowerCase().includes(t))
          out.push({ href: `${p.href}#${h.id}`, label: h.text, where: p.title });
      }
    }
    return out.slice(0, 10);
  }, [q, pages]);

  // Highlight the section being read in the table of contents.
  useEffect(() => {
    if (!page) return;
    const els = page.headings
      .map((h) => document.getElementById(h.id))
      .filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [page, pathname]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_13rem]">
      <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
        <div className="relative" role="search">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search the docs"
            placeholder="Search the docs"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        {results ? (
          <ul className="mt-4 space-y-1" aria-label="Search results" aria-live="polite">
            {results.length === 0 && (
              <li className="px-2 py-2 text-sm text-muted">Nothing in the docs matches “{q}”.</li>
            )}
            {results.map((r) => (
              <li key={r.href + r.label}>
                <Link
                  href={r.href}
                  onClick={() => setQ("")}
                  className="block rounded-md px-2 py-1.5 text-sm hover:bg-surface-2"
                >
                  <span className="block">{r.label}</span>
                  <span className="block truncate text-xs text-muted">{r.where}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <nav aria-label="Docs" className="mt-6 space-y-6">
            {groups.map((g) => (
              <div key={g}>
                <h2 className="px-2 text-xs font-medium uppercase tracking-wide text-muted">{g}</h2>
                <ul className="mt-2 space-y-0.5">
                  {pages
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <li key={p.href}>
                        <Link
                          href={p.href}
                          aria-current={p.href === pathname ? "page" : undefined}
                          className={cn(
                            "block rounded-md px-2 py-1.5 text-sm transition-colors",
                            p.href === pathname
                              ? "bg-surface-2 font-medium text-text"
                              : "text-muted hover:text-text",
                          )}
                        >
                          {p.title}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </nav>
        )}
      </aside>

      <div className="min-w-0">
        <article className="prose-gage">{children}</article>
        <nav
          aria-label="Previous and next page"
          className="mt-14 flex justify-between gap-4 border-t border-border pt-6 text-sm"
        >
          {pages[idx - 1] ? (
            <Link
              href={pages[idx - 1]!.href}
              className="inline-flex items-center gap-1.5 text-muted hover:text-text"
            >
              <ArrowLeft size={14} aria-hidden="true" /> {pages[idx - 1]!.title}
            </Link>
          ) : (
            <span />
          )}
          {pages[idx + 1] && (
            <Link
              href={pages[idx + 1]!.href}
              className="inline-flex items-center gap-1.5 text-ember-ink hover:underline"
            >
              {pages[idx + 1]!.title} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </nav>
      </div>

      {page && page.headings.length > 1 && (
        <nav aria-label="On this page" className="hidden xl:block">
          <div className="sticky top-24">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted">On this page</h2>
            <ul className="mt-3 space-y-1.5 border-l border-border">
              {page.headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className={cn(
                      "-ml-px block border-l py-0.5 pl-3 text-sm transition-colors",
                      active === h.id
                        ? "border-ember text-text"
                        : "border-transparent text-muted hover:text-text",
                    )}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      )}
    </div>
  );
}
