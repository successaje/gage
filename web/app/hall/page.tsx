import type { Metadata } from "next";
import { Suspense } from "react";
import { Hall } from "./hall";

export const metadata: Metadata = {
  title: "Hall",
  description: "Authors by Standing, top breakers, longest-held claims and biggest pots.",
};

export default function Page() {
  return (
    <Suspense>
      <Hall />
    </Suspense>
  );
}
