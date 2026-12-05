import type { Metadata } from "next";
import { Breaks } from "./breaks";

export const metadata: Metadata = { title: "Your breaks" };

export default function Page() {
  return <Breaks />;
}
