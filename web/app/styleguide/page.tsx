import type { Metadata } from "next";
import { Styleguide } from "./styleguide";

export const metadata: Metadata = { title: "Style guide", robots: { index: false } };

export default function Page() {
  return <Styleguide />;
}
