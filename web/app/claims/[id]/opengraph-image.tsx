import { formatGnot } from "@/lib/format";
import { DEFAULT_NETWORK, NETWORKS } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "A Gage claim";
export const size = ogSize;
export const contentType = "image/png";

// Built from chain data: title, pot and state.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const net = NETWORKS[DEFAULT_NETWORK];
  try {
    const c = await registry.claim(net, Number(id), AbortSignal.timeout(3000));
    const title = c.title.replace(/^example:\s*/i, "");
    const s = c.state;
    return ogImage({
      eyebrow: `Claim #${c.id} · ${net.chainId}`,
      title,
      big:
        s === "broken"
          ? `Broken for ${formatGnot(c.payout)} GNOT`
          : s === "held"
            ? "Held to expiry"
            : s === "pending"
              ? "Not staked yet"
              : `${formatGnot(c.pot)} GNOT at stake`,
      bigColor:
        s === "broken"
          ? "#F2445E"
          : s === "held"
            ? "#3DDC97"
            : s === "pending"
              ? "#8A94A3"
              : "#FF7A3D",
      footer:
        s === "open" || s === "expiring"
          ? "Find an input that breaks it and the chain pays you."
          : "Stake on your code. The chain pays whoever breaks it.",
    });
  } catch {
    return ogImage({
      eyebrow: `Claim #${id}`,
      title: "A claim with a stake behind it",
      footer: "Stake on your code. The chain pays whoever breaks it.",
    });
  }
}
