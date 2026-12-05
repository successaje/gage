import { ImageResponse } from "next/og";

// Shared layout for share images: iron background, the mark, a headline and
// one line of facts read from the chain.

export const ogSize = { width: 1200, height: 630 };

const Mark = () => (
  <svg
    width="56"
    height="56"
    viewBox="0 0 32 32"
    fill="none"
    stroke="#FF7A3D"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M24.2 10.2A10 10 0 1 0 26 16h-7.5v3.6" />
    <path d="M11.6 7v4.6M16.6 6v4.8" />
  </svg>
);

export function ogImage({
  eyebrow,
  title,
  big,
  bigColor = "#E8ECF1",
  footer,
}: {
  eyebrow: string;
  title: string;
  big?: string;
  bigColor?: string;
  footer: string;
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#0B0D10",
        color: "#E8ECF1",
        padding: 72,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Mark />
        <div style={{ fontSize: 40, fontWeight: 600 }}>Gage</div>
        <div style={{ marginLeft: "auto", fontSize: 26, color: "#8A94A3" }}>{eyebrow}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            fontSize: title.length > 60 ? 52 : 64,
            fontWeight: 600,
            lineHeight: 1.12,
            letterSpacing: -1,
          }}
        >
          {title}
        </div>
        {big && <div style={{ fontSize: 76, fontWeight: 700, color: bigColor }}>{big}</div>}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 26,
          color: "#8A94A3",
          borderTop: "1px solid #232832",
          paddingTop: 24,
        }}
      >
        {footer}
      </div>
    </div>,
    ogSize,
  );
}
