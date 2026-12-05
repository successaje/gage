"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { isAddress } from "@/lib/format";

/** A search box that sends a claim number, an address or text to the right page. */
export function NotFoundSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className="relative mx-auto mt-8 max-w-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const t = q.trim();
        if (!t) return;
        if (/^#?\d+$/.test(t)) router.push(`/claims/${t.replace("#", "")}`);
        else if (isAddress(t)) router.push(`/u/${t}`);
        else router.push(`/claims?q=${encodeURIComponent(t)}`);
      }}
    >
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label="Search claims"
        placeholder="Claim number, title or g1… address"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="pl-9"
      />
    </form>
  );
}
