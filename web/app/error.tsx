"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { buttonClass } from "@/components/ui/button-class";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset(): void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="display text-3xl">This page broke, and nobody gets paid for it</h1>
      <p className="mt-3 text-muted">
        Something went wrong while drawing this page. Your receipts and anything on chain are
        untouched. Try again; if it keeps happening, the page address and the code below help us
        find it.
      </p>
      {error.digest && <p className="tnum mt-3 text-xs text-muted">Error code: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/claims" className={buttonClass("secondary")}>
          Explore claims
        </Link>
        <Link href="/" className={buttonClass("ghost")}>
          Home
        </Link>
      </div>
    </div>
  );
}
