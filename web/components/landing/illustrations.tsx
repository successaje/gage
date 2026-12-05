"use client";

import { useEffect, useRef, useState } from "react";

/** Animations run only while the illustration is on screen. */
function Stage({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} role="img" aria-label={label} className={on ? "illo illo-on" : "illo"}>
      <svg
        viewBox="0 0 160 110"
        className="h-28 w-40"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </div>
  );
}

const ink = "var(--text)";
const dim = "var(--border-strong)";

/** A glove drops onto a stone. */
export function ThrowDownIllo() {
  return (
    <Stage label="A glove drops onto a stone slab">
      <path d="M30 92h100l-8 12H38z" stroke={dim} strokeWidth="1.5" />
      <path
        className="illo-dust"
        d="M52 90l-8-5M108 90l8-5M46 92h-9M114 92h9"
        stroke="var(--ember)"
        strokeWidth="1.5"
      />
      <g className="illo-drop" stroke={ink} strokeWidth="1.75">
        <path d="M66 74V52a4 4 0 0 1 8 0v12m0-14v-2a4 4 0 0 1 8 0v16m0-13a4 4 0 0 1 8 0v15" />
        <path d="M90 68l4-4a4.2 4.2 0 0 1 6 6l-8 9v5H66V74" />
        <path d="M63 84h32v7H63z" />
      </g>
    </Stage>
  );
}

/** Inputs bounce off a shield. */
export function TryIllo() {
  return (
    <Stage label="Inputs bounce off a shield">
      <path
        d="M104 22 80 30v24c0 18 10 30 24 38 14-8 24-20 24-38V30z"
        stroke={ink}
        strokeWidth="1.75"
      />
      <circle className="illo-dot illo-dot-1" cx="20" cy="40" r="3.5" fill="var(--ember)" />
      <circle className="illo-dot illo-dot-2" cx="20" cy="58" r="3.5" fill="var(--ember)" />
      <circle className="illo-dot illo-dot-3" cx="20" cy="76" r="3.5" fill="var(--ember)" />
    </Stage>
  );
}

/** A shield cracks, then one holds. */
export function BreakOrStandIllo() {
  return (
    <Stage label="One shield cracks, another holds">
      <path
        d="M48 22 24 30v24c0 18 10 30 24 38 14-8 24-20 24-38V30z"
        stroke={ink}
        strokeWidth="1.75"
      />
      <path
        className="illo-crack"
        d="M52 24 42 44l11 7-9 15 7 5-5 19"
        stroke="var(--broken)"
        strokeWidth="2"
        pathLength={1}
      />
      <path
        d="M112 22 88 30v24c0 18 10 30 24 38 14-8 24-20 24-38V30z"
        stroke={dim}
        strokeWidth="1.75"
      />
      <path
        className="illo-trace"
        d="M112 22 88 30v24c0 18 10 30 24 38 14-8 24-20 24-38V30z"
        stroke="var(--held)"
        strokeWidth="2"
        pathLength={1}
      />
      <path
        className="illo-check"
        d="m102 56 8 8 13-14"
        stroke="var(--held)"
        strokeWidth="2"
        pathLength={1}
      />
    </Stage>
  );
}
