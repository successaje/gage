"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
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
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">
            Stake on your code. The chain pays whoever breaks it.
          </p>
        </div>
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
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 text-xs text-muted sm:px-6">
          <span>Built on Gno.land</span>
          <span className="tnum" aria-live="off">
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
