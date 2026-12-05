import type { Metadata } from "next";
import { WizardLoader } from "./wizard-loader";

export const metadata: Metadata = {
  title: "Throw down a gage",
  description: "Write a claim about your Gno code, deploy it, and stake GNOT behind it.",
};

export default function Page() {
  return (
    <WizardLoader />
  );
}
