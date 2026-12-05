import { ogImage, ogSize } from "@/lib/og";

export const alt = "Gage: stake on your code. The chain pays whoever breaks it.";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Claims with stakes, on Gno",
    title: "Stake on your code. The chain pays whoever breaks it.",
    footer: "No judge, no committee, no appeal.",
  });
}
