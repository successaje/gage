"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button-class";
import { formatInt } from "@/lib/format";
import { gnowebUrl } from "@/lib/gno/networks";
import { useHeight } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";

// A community link exists only if its URL is configured. Nothing is linked
// that does not exist.
const GITHUB = process.env.NEXT_PUBLIC_GITHUB_URL;
const COMMUNITY = [
  { label: "X", href: process.env.NEXT_PUBLIC_X_URL },
  { label: "Discord", href: process.env.NEXT_PUBLIC_DISCORD_URL },
  { label: "Telegram", href: process.env.NEXT_PUBLIC_TELEGRAM_URL },
].filter((l): l is { label: string; href: string } => !!l.href);

function Col({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  if (links.length === 0) return null;
  return (
    <div>
      <h2 className="text-xs font-medium uppercase tracking-wide text-muted">{title}</h2>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            {l.href.startsWith("/") ? (
              <Link href={l.href} className="text-sm text-text/80 hover:text-ember-ink">
                {l.label}
              </Link>
            ) : (
              <a
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-text/80 hover:text-ember-ink"
              >
                {l.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  const net = useNetwork();
  const height = useHeight();
  const dev = [
    ...(GITHUB ? [{ label: "GitHub", href: GITHUB }] : []),
    { label: "CLI", href: "/docs/breaking-claims#from-the-terminal" },
    ...(net.registry ? [{ label: "Contracts on gnoweb", href: gnowebUrl(net, net.registry) }] : []),
    { label: "Badge guide", href: "/docs/badges" },
  ];
  return (
    <footer className="relative mt-32 overflow-hidden border-t border-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--ember),transparent)] opacity-60"
      />
      <div className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <div className="flex flex-col justify-between gap-8 border-b border-border pb-12 md:flex-row md:items-end">
          <div>
            <Logo />
            <p className="display mt-5 max-w-md text-2xl leading-snug sm:text-3xl">
              Stake on your code. The chain pays whoever breaks it.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/new" className={buttonClass("primary", "md")}>
              Throw down a gage
            </Link>
            <Link href="/claims" className={buttonClass("secondary", "md")}>
              Explore claims
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 py-12 md:grid-cols-4">
          <Col
            title="Product"
            links={[
              { label: "Explore", href: "/claims" },
              { label: "Throw down", href: "/new" },
              { label: "Hall", href: "/hall" },
              { label: "Activity", href: "/activity" },
            ]}
          />
          <Col
            title="Learn"
            links={[
              { label: "Docs", href: "/docs" },
              { label: "Writing claims", href: "/docs/writing-claims" },
              { label: "Security", href: "/docs/security" },
              { label: "FAQ", href: "/docs/faq" },
            ]}
          />
          <Col title="Developers" links={dev} />
          <Col title="Community" links={COMMUNITY} />
        </div>
      </div>
      <p className="wordmark-xl -mb-[0.1em] text-center" aria-hidden="true">
        Gage
      </p>
      <div className="relative border-t border-border bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 text-xs text-muted sm:px-6">
          <span>Built on Gno.land</span>
          <span className="tnum" aria-live="off">
            <span className="live-dot mr-2 inline-block align-middle" aria-hidden="true" />
            {net.chainId} · block{" "}
            <span className="inline-block min-w-[7ch]">
              {height.data ? formatInt(height.data) : height.isError ? "unreachable" : "…"}
            </span>
          </span>
          <span>Apache-2.0</span>
          <span className="sm:ml-auto">Not affiliated with Gno.land.</span>
        </div>
      </div>
    </footer>
  );
}
