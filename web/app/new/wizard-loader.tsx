"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/basics";

// The wizard starts from the URL and a draft in localStorage, so it is
// rendered in the browser only.
const Wizard = dynamic(() => import("./wizard"), {
  ssr: false,
  loading: () => (
    <div aria-busy="true" aria-label="Loading the wizard">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-10 h-8 w-full" />
      <Skeleton className="mt-10 h-72 w-full max-w-3xl" />
    </div>
  ),
});

export function WizardLoader() {
  return <Wizard />;
}
