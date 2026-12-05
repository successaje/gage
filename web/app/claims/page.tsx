import type { Metadata } from "next";
import { Suspense } from "react";
import { Explore } from "./explore";

export const metadata: Metadata = {
  title: "Explore claims",
  description: "Every claim in the Gage registry: open, expiring, broken and held.",
};

export default function Page() {
  return (
    <Suspense>
      <Explore />
    </Suspense>
  );
}
