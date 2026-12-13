"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Menu, Search } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { CommitLockIcon } from "@/components/brand/icons";
import { Sheet } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { usePendingBreaks } from "@/lib/hooks/breaks";
import { useNetwork } from "@/lib/hooks/settings";
import { BreakTray } from "./break-tray";
import { CommandMenu } from "./command-menu";
import { AccountButton, ConnectDialog } from "./connect";

const NAV = [
  { href: "/claims", label: "Explore" },
  { href: "/hall", label: "Hall" },
  { href: "/activity", label: "Activity" },
  { href: "/docs", label: "Docs" },
];

export function NetworkPill() {
  const net = useNetwork();
  return (
    <Tooltip
      content={
        net.testnet
          ? `${net.name}. This is not mainnet: GNOT here has no value. Change network in Settings.`
          : net.name
      }
    >
      <Link
        href="/settings"
        className={cn(
          "tnum hidden h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs sm:inline-flex",
          net.testnet
            ? "border-expiring-ink/50 text-expiring-ink"
            : "border-border-strong text-muted",
        )}
      >
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
        {net.chainId}
      </Link>
    </Tooltip>
  );
}

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [tray, setTray] = useState(false);
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState(false);
  const { ready, live } = usePendingBreaks();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const iconBtn =
    "relative grid size-9 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-text pointer-coarse:size-11";

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-md focus:bg-ember focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <div
          className={cn(
            "mx-auto flex h-14 max-w-6xl items-center gap-5 rounded-2xl border px-3 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 sm:px-4",
            scrolled
              ? "border-[var(--hairline)] bg-[var(--glass)] shadow-[0_10px_40px_-18px_rgb(0_0_0/0.7)] backdrop-blur-xl backdrop-saturate-150"
              : "border-transparent bg-transparent",
          )}
        >
          <Link href="/" aria-label="Gage home" className="rounded pl-1">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center md:flex">
            {NAV.map((n) => {
              const on = pathname === n.href || pathname.startsWith(n.href + "/");
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    on ? "text-text" : "text-muted hover:text-text",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="nav-on"
                      className="absolute inset-0 -z-10 rounded-full border border-[var(--hairline)] bg-surface-2"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmd(true)}
              className="hidden h-8 items-center gap-2 rounded-md border border-border-strong px-2.5 text-xs text-muted hover:text-text lg:inline-flex"
              aria-label="Search (Command K)"
            >
              <Search size={14} aria-hidden="true" />
              Search
              <kbd className="tnum rounded border border-border px-1 text-[0.625rem]">⌘K</kbd>
            </button>
            <NetworkPill />
            <button
              type="button"
              className={iconBtn}
              onClick={() => setTray(true)}
              aria-label={
                live.length > 0
                  ? `Your breaks: ${live.length} pending, ${ready} ready to reveal`
                  : "Your breaks"
              }
            >
              <CommitLockIcon size={19} />
              {live.length > 0 && (
                <span
                  className={cn(
                    "tnum absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.625rem] font-semibold",
                    ready > 0
                      ? "bg-ember text-on-accent"
                      : "bg-surface-2 text-text ring-1 ring-border-strong",
                  )}
                  aria-hidden="true"
                >
                  {live.length}
                </span>
              )}
            </button>
            <AccountButton />
            <button
              type="button"
              className={cn(iconBtn, "md:hidden")}
              onClick={() => setMenu(true)}
              aria-label="Open menu"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <Sheet open={menu} onOpenChange={setMenu} title="Menu" side="top">
        <nav aria-label="Mobile" className="-mx-2 flex flex-col">
          {[
            ...NAV,
            { href: "/new", label: "Throw down a gage" },
            { href: "/me/breaks", label: "Your breaks" },
            { href: "/settings", label: "Settings" },
          ].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMenu(false)}
              className="flex h-14 items-center rounded-md px-3 text-lg font-medium hover:bg-surface-2"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </Sheet>
      <BreakTray open={tray} onOpenChange={setTray} />
      <CommandMenu open={cmd} onOpenChange={setCmd} />
      <ConnectDialog />
    </>
  );
}
