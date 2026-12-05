"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "./basics";

// CodeMirror is large, so it is loaded only where an editor is shown.
const Inner = dynamic(() => import("./code-editor-inner"), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] w-full" />,
});

export function CodeEditor(props: {
  value: string;
  onChange(v: string): void;
  height?: string;
  label: string;
}) {
  return <Inner {...props} />;
}
