"use client";

import Link from "next/link";
import { BadgeSnippet } from "@/components/claim/panels";
import { PageHeader } from "@/components/ui/states";
import { useClaim } from "@/lib/hooks/chain";

export function BadgePage({ id }: { id: number }) {
  const claim = useClaim(id);
  return (
    <div className="max-w-2xl">
      <PageHeader title={`Badge for claim #${id}`}>
        {claim.data
          ? claim.data.title.replace(/^example:\s*/i, "")
          : "A live badge for a package README."}
      </PageHeader>
      <div className="rounded-lg border border-border bg-surface-1 p-6">
        <BadgeSnippet id={id} />
      </div>
      <div className="mt-6 space-y-3 text-sm text-muted">
        <p>
          The image is drawn by the registry realm itself and passed through this site unchanged, so
          it always shows the current pot and state. It is cached for about a minute.
        </p>
        <p>
          <Link href={`/claims/${id}`} className="text-ember-ink hover:underline">
            Open the claim
          </Link>{" "}
          ·{" "}
          <Link href="/docs/badges" className="text-ember-ink hover:underline">
            Badge guide
          </Link>
        </p>
      </div>
    </div>
  );
}
