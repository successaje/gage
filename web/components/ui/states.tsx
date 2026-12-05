"use client";

import Link from "next/link";
import { CloudOff, Unplug } from "lucide-react";
import { NotDeployedError } from "@/lib/gno/registry";
import { useNetwork } from "@/lib/hooks/settings";
import { EmptyState } from "./basics";
import { Button } from "./button";
import { buttonClass } from "./button-class";

/** The error state shared by every page that reads the chain. */
export function ChainError({ error, retry }: { error: unknown; retry?(): void }) {
  const net = useNetwork();
  if (error instanceof NotDeployedError) {
    return (
      <EmptyState
        icon={<Unplug size={28} aria-hidden="true" />}
        title={`Gage is not deployed on ${net.name} yet`}
        action={
          <Link href="/settings" className={buttonClass("secondary")}>
            Choose another network
          </Link>
        }
      >
        The registry realm has no address on this network, so there is nothing to show. Nothing is
        wrong with your connection.
      </EmptyState>
    );
  }
  return (
    <EmptyState
      icon={<CloudOff size={28} aria-hidden="true" />}
      title={`Cannot read from ${net.name}`}
      action={
        <div className="flex gap-3">
          {retry && (
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          )}
          <Link href="/settings" className={buttonClass("ghost")}>
            Network settings
          </Link>
        </div>
      }
    >
      {error instanceof Error ? error.message : "The chain did not answer."}
      {net.id === "local" && " If you are developing locally, start the chain with `make dev`."}
    </EmptyState>
  );
}

export function PageHeader({
  title,
  children,
  actions,
}: {
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-3xl">{title}</h1>
        {children && <p className="mt-2 max-w-2xl text-muted">{children}</p>}
      </div>
      {actions}
    </div>
  );
}
