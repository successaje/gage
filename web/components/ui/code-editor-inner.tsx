"use client";

import CodeMirror from "@uiw/react-codemirror";
import { go } from "@codemirror/lang-go";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

const theme = EditorView.theme({
  "&": {
    backgroundColor: "var(--surface-1)",
    color: "var(--text)",
    fontSize: "13px",
    border: "1px solid var(--border-strong)",
    borderRadius: "10px",
    overflow: "hidden",
  },
  "&.cm-focused": { outline: "2px solid var(--ember)", outlineOffset: "1px" },
  ".cm-content": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.5rem",
    caretColor: "var(--ember)",
  },
  ".cm-gutters": {
    backgroundColor: "var(--surface-1)",
    color: "var(--text-muted)",
    border: "none",
  },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--surface-2) 70%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--text)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--ember) 28%, transparent) !important",
  },
  ".cm-cursor": { borderLeftColor: "var(--ember)" },
});

const highlight = HighlightStyle.define([
  { tag: t.comment, color: "var(--text-muted)", fontStyle: "italic" },
  { tag: [t.keyword, t.definitionKeyword, t.controlKeyword], color: "var(--ember-ink)" },
  { tag: [t.string, t.character], color: "var(--held-ink)" },
  { tag: [t.number, t.bool, t.null], color: "var(--expiring-ink)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--gold-ink)" },
  { tag: t.typeName, color: "var(--gold-ink)" },
]);

export default function CodeEditorInner({
  value,
  onChange,
  height = "420px",
  label,
}: {
  value: string;
  onChange(v: string): void;
  height?: string;
  label: string;
}) {
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      height={height}
      theme={theme}
      aria-label={label}
      extensions={[
        go(),
        syntaxHighlighting(highlight),
        EditorView.contentAttributes.of({ "aria-label": label }),
      ]}
      basicSetup={{ foldGutter: false, highlightActiveLineGutter: true, tabSize: 4 }}
    />
  );
}
