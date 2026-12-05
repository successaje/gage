import type { Metadata } from "next";
import Link from "next/link";
import { BadgePage } from "./badge-page";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Badge for claim #${id}` };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) {
    return (
      <p className="text-muted">
        That is not a claim number.{" "}
        <Link href="/claims" className="text-ember-ink hover:underline">
          Browse claims
        </Link>
      </p>
    );
  }
  return <BadgePage id={n} />;
}
