import type { Metadata } from "next";
import { cache } from "react";
import { formatGnot } from "@/lib/format";
import { DEFAULT_NETWORK, NETWORKS } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";
import { ClaimView } from "./claim-view";

type Props = { params: Promise<{ id: string }> };

// One read of the claim per request, shared by the metadata and the page.
// It is read from the default network; a visitor who has chosen another
// network gets that network's data as soon as the page hydrates.
const loadClaim = cache(async (id: number) => {
  try {
    return await registry.claim(NETWORKS[DEFAULT_NETWORK], id, AbortSignal.timeout(2500));
  } catch {
    return null;
  }
});

// Titles and descriptions for sharing come from the default network.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = Number(id) > 0 ? await loadClaim(Number(id)) : null;
  if (c) {
    const title = c.title.replace(/^example:\s*/i, "");
    const money =
      c.state === "broken"
        ? `Broken for ${formatGnot(c.payout)} GNOT.`
        : c.state === "held"
          ? "Held to expiry."
          : `${formatGnot(c.pot)} GNOT at stake.`;
    return { title, description: `${money} ${c.property}`.slice(0, 200) };
  }
  return { title: `Claim #${id}` };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const n = Number(id);
  return <ClaimView id={n} initial={n > 0 ? await loadClaim(n) : null} />;
}
