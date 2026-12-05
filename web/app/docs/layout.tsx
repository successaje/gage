import { DocsShell } from "@/components/layout/docs-shell";
import { docPages } from "@/lib/docs";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsShell pages={docPages()}>{children}</DocsShell>;
}
