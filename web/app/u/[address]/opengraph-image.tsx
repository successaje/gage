import { formatGnot, formatInt, isAddress, shortAddress } from "@/lib/format";
import { DEFAULT_NETWORK, NETWORKS } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "A Gage profile";
export const size = ogSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const net = NETWORKS[DEFAULT_NETWORK];
  const name = isAddress(address) ? shortAddress(address, 8, 6) : "Unknown address";
  try {
    const p = await registry.profile(net, address, AbortSignal.timeout(3000));
    return ogImage({
      eyebrow: `Profile · ${net.chainId}`,
      title: name,
      big: `${formatInt(p.standing)} Standing`,
      bigColor: "#E8C46A",
      footer: `${p.held} held · ${p.broken} broken · ${formatGnot(p.earned)} GNOT earned by breaking`,
    });
  } catch {
    return ogImage({
      eyebrow: "Profile",
      title: name,
      footer: "Stake on your code. The chain pays whoever breaks it.",
    });
  }
}
