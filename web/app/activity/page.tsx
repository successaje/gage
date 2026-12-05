import type { Metadata } from "next";
import { ActivityFeed } from "./feed";

export const metadata: Metadata = {
  title: "Activity",
  description: "Every stake, commit, reveal, break and settlement in the Gage registry.",
};

export default function Page() {
  return <ActivityFeed />;
}
