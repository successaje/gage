import type { Metadata } from "next";
import { formatGnot } from "@/lib/format";
import { DEFAULT_NETWORK, NETWORKS } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";
import { ClaimView } from "./claim-view";

type Props = { params: Promise<{ id: string }> };

// Titles and descriptions for sharing come from the default network.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const c = await registry.claim(NETWORKS[DEFAULT_NETWORK], Number(id), AbortSignal.timeout(2500));
    const title = c.title.replace(/^example:\s*/i, "");
    const money =
      c.state === "broken"
        ? `Broken for ${formatGnot(c.payout)} GNOT.`
        : c.state === "held"
          ? "Held to expiry."
          : `${formatGnot(c.pot)} GNOT at stake.`;
    return { title, description: `${money} ${c.property}`.slice(0, 200) };
  } catch {
    return { title: `Claim #${id}` };
  }
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <ClaimView id={Number(id)} />;
}
