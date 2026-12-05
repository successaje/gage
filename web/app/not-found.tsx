import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button-class";
import { NotFoundSearch } from "@/components/layout/not-found-search";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <LogoMark size={44} className="mx-auto text-muted" />
      <h1 className="display mt-6 text-3xl">Nothing was thrown down here</h1>
      <p className="mt-3 text-muted">
        There is no page at this address. If you were looking for a claim, search for it by number,
        title or author.
      </p>
      <NotFoundSearch />
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/claims" className={buttonClass("secondary")}>
          Explore claims
        </Link>
        <Link href="/docs" className={buttonClass("ghost")}>
          Docs
        </Link>
        <Link href="/" className={buttonClass("ghost")}>
          Home
        </Link>
      </div>
    </div>
  );
}
