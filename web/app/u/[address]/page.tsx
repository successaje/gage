import type { Metadata } from "next";
import { shortAddress } from "@/lib/format";
import { Profile } from "./profile";

type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return {
    title: `${shortAddress(address)} on Gage`,
    description: `Standing, claims and breaks of ${address}.`,
  };
}

export default async function Page({ params }: Props) {
  const { address } = await params;
  return <Profile address={address} />;
}
