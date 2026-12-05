import type { SVGProps } from "react";

// Custom icons in the same style as Lucide: 24px grid, 1.5px stroke, round
// caps and joins. The SVG sources are also in /brand/icons.

type P = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...p }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...p}
    >
      {children}
    </svg>
  );
}

/** A gauntlet: the thing you throw down. */
export const GageIcon = (p: P) => (
  <Base {...p}>
    <path d="M7 13V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5V5a1.5 1.5 0 0 1 3 0v6m0-5a1.5 1.5 0 0 1 3 0v6.5" />
    <path d="M16 12.5 17.6 11a1.6 1.6 0 0 1 2.3 2.2L17 16.5V18H7v-5" />
    <path d="M6 18h12v3H6z" />
  </Base>
);

/** A wax seal: a stake has been set. */
export const SealIcon = (p: P) => (
  <Base {...p}>
    <path d="m12 3 1.9 1.6 2.5-.2.9 2.3 2.1 1.3-.6 2.4 1 2.3-1.9 1.6-.2 2.5-2.4.5-1.5 2-2.3-.9-2.3.9-1.5-2-2.4-.5-.2-2.5-1.9-1.6 1-2.3-.6-2.4 2.1-1.3.9-2.3 2.5.2z" />
    <circle cx="12" cy="12" r="3.25" />
  </Base>
);

/** A crack: the claim broke. */
export const CrackIcon = (p: P) => (
  <Base {...p}>
    <path d="M13 2 9.5 8.5l4 2.5-3.5 5 2.5 1.5L10 22" />
    <path d="m13.5 11 3 .5M9.5 8.5 6.5 9" />
  </Base>
);

/** A shield with a check: the claim held. */
export const ShieldHeldIcon = (p: P) => (
  <Base {...p}>
    <path d="M12 3 5 5.5V11c0 4.6 2.9 8 7 10 4.1-2 7-5.4 7-10V5.5z" />
    <path d="m9 12 2.2 2.2L15.2 10" />
  </Base>
);

/** A padlock over a hash mark: an input is committed but hidden. */
export const CommitLockIcon = (p: P) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    <path d="M10.5 13.5v4M13.5 13.5v4M9 14.8h6M9 16.3h6" />
  </Base>
);

/** A key: reveal the committed input. */
export const RevealKeyIcon = (p: P) => (
  <Base {...p}>
    <circle cx="8" cy="15.5" r="4" />
    <path d="m11 12.6 8.5-8.1M16 8l2.5 2.5M18.6 5.4 21 7.8" />
  </Base>
);

/** An ember: GNOT at stake. */
export const EmberIcon = (p: P) => (
  <Base {...p}>
    <path d="M12 21c3.6 0 6-2.5 6-5.8 0-2.4-1.3-4-2.6-5.5-.6 1.3-1.3 2-2.2 2.3.3-3-1-6-3.9-8 .2 2.6-.9 4.3-2.2 5.900C5.9 11.5 5 13.1 5 15.2 5 18.5 8.4 21 12 21z" />
    <path d="M12 21c-1.5 0-2.5-1.1-2.5-2.5 0-1.3.9-2.1 2.5-3.5 1.6 1.4 2.5 2.2 2.5 3.5 0 1.4-1 2.5-2.5 2.500z" />
  </Base>
);
