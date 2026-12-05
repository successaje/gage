// Generates the brand kit in /brand and the app icons in web/app from one
// set of path data, so the logo cannot drift between places.
//   node scripts/brand.mjs      (run from web/)
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const brand = path.resolve("..", "brand");
const app = path.resolve("app");
const EMBER = "#FF7A3D";
const IRON = "#0B0D10";
const TEXT = "#E8ECF1";
const INK = "#14171C";

const MARK = `<path d="M24.2 10.2A10 10 0 1 0 26 16h-7.5v3.6"/><path d="M11.6 7v4.6M16.6 6v4.8"/>`;
const stroke = (c, w = 2.4) =>
  `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const svg = (w, h, vb, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>\n`;
const word = (x, y, size, c, anchor = "start") =>
  `<text x="${x}" y="${y}" font-family="Fraunces, Georgia, serif" font-size="${size}" font-weight="500" letter-spacing="-0.6" fill="${c}" text-anchor="${anchor}">Gage</text>`;

const files = {
  "logo/gage-mark.svg": svg(64, 64, "0 0 32 32", `<g ${stroke(EMBER)}>${MARK}</g>`),
  "logo/gage-mark-mono-light.svg": svg(64, 64, "0 0 32 32", `<g ${stroke(TEXT)}>${MARK}</g>`),
  "logo/gage-mark-mono-dark.svg": svg(64, 64, "0 0 32 32", `<g ${stroke(INK)}>${MARK}</g>`),
  "logo/gage-wordmark.svg": svg(120, 48, "0 0 120 48", word(4, 35, 36, TEXT)),
  "logo/gage-wordmark-dark.svg": svg(120, 48, "0 0 120 48", word(4, 35, 36, INK)),
  "logo/gage-lockup-horizontal.svg": svg(
    176,
    48,
    "0 0 176 48",
    `<g transform="translate(4 4) scale(1.25)" ${stroke(EMBER)}>${MARK}</g>${word(56, 35, 36, TEXT)}`,
  ),
  "logo/gage-lockup-horizontal-dark.svg": svg(
    176,
    48,
    "0 0 176 48",
    `<g transform="translate(4 4) scale(1.25)" ${stroke(EMBER)}>${MARK}</g>${word(56, 35, 36, INK)}`,
  ),
  "logo/gage-lockup-stacked.svg": svg(
    128,
    128,
    "0 0 128 128",
    `<g transform="translate(32 8) scale(2)" ${stroke(EMBER)}>${MARK}</g>${word(64, 112, 36, TEXT, "middle")}`,
  ),
  "logo/gage-lockup-stacked-dark.svg": svg(
    128,
    128,
    "0 0 128 128",
    `<g transform="translate(32 8) scale(2)" ${stroke(EMBER)}>${MARK}</g>${word(64, 112, 36, INK, "middle")}`,
  ),
  // App icon: the mark on iron, with room around it.
  "icon/app-icon.svg": svg(
    512,
    512,
    "0 0 512 512",
    `<rect width="512" height="512" rx="112" fill="${IRON}"/><g transform="translate(96 96) scale(10)" ${stroke(EMBER)}>${MARK}</g>`,
  ),
  "icon/favicon.svg": svg(
    32,
    32,
    "0 0 32 32",
    `<rect width="32" height="32" rx="7" fill="${IRON}"/><g transform="translate(4 4) scale(0.75)" ${stroke(EMBER, 3)}>${MARK}</g>`,
  ),
  "og/og-template.svg": svg(
    1200,
    630,
    "0 0 1200 630",
    `<rect width="1200" height="630" fill="${IRON}"/><g transform="translate(72 72) scale(1.75)" ${stroke(EMBER)}>${MARK}</g>` +
      `<text x="146" y="114" font-family="Geist, Arial, sans-serif" font-size="40" font-weight="600" fill="${TEXT}">Gage</text>` +
      `<text x="1128" y="110" font-family="Geist, Arial, sans-serif" font-size="26" fill="#8A94A3" text-anchor="end">{eyebrow}</text>` +
      `<text x="72" y="330" font-family="Geist, Arial, sans-serif" font-size="64" font-weight="600" fill="${TEXT}">{title}</text>` +
      `<text x="72" y="430" font-family="Geist, Arial, sans-serif" font-size="76" font-weight="700" fill="${EMBER}">{amount}</text>` +
      `<path d="M72 510H1128" stroke="#232832"/>` +
      `<text x="72" y="560" font-family="Geist, Arial, sans-serif" font-size="26" fill="#8A94A3">{footer}</text>`,
  ),
};

const icon = (inner) =>
  svg(
    24,
    24,
    "0 0 24 24",
    `<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`,
  );
const icons = {
  gage: `<path d="M7 13V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5V5a1.5 1.5 0 0 1 3 0v6m0-5a1.5 1.5 0 0 1 3 0v6.5"/><path d="M16 12.5 17.6 11a1.6 1.6 0 0 1 2.3 2.2L17 16.5V18H7v-5"/><path d="M6 18h12v3H6z"/>`,
  seal: `<path d="m12 3 1.9 1.6 2.5-.2.9 2.3 2.1 1.3-.6 2.4 1 2.3-1.9 1.6-.2 2.5-2.4.5-1.5 2-2.3-.9-2.3.9-1.5-2-2.4-.5-.2-2.5-1.9-1.6 1-2.3-.6-2.4 2.1-1.3.9-2.3 2.5.2z"/><circle cx="12" cy="12" r="3.25"/>`,
  crack: `<path d="M13 2 9.5 8.5l4 2.5-3.5 5 2.5 1.5L10 22"/><path d="m13.5 11 3 .5M9.5 8.5 6.5 9"/>`,
  "shield-held": `<path d="M12 3 5 5.5V11c0 4.6 2.9 8 7 10 4.1-2 7-5.4 7-10V5.5z"/><path d="m9 12 2.2 2.2L15.2 10"/>`,
  "commit-lock": `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M10.5 13.5v4M13.5 13.5v4M9 14.8h6M9 16.3h6"/>`,
  "reveal-key": `<circle cx="8" cy="15.5" r="4"/><path d="m11 12.6 8.5-8.1M16 8l2.5 2.5M18.6 5.4 21 7.8"/>`,
  ember: `<path d="M12 21c3.6 0 6-2.5 6-5.8 0-2.4-1.3-4-2.6-5.5-.6 1.3-1.3 2-2.2 2.3.3-3-1-6-3.9-8 .2 2.6-.9 4.3-2.2 5.9C5.9 11.5 5 13.1 5 15.2 5 18.5 8.4 21 12 21z"/><path d="M12 21c-1.5 0-2.5-1.1-2.5-2.5 0-1.3.9-2.1 2.5-3.5 1.6 1.4 2.5 2.2 2.5 3.5 0 1.4-1 2.5-2.5 2.5z"/>`,
};
for (const [name, inner] of Object.entries(icons))
  files[`icons/${name}.svg`] = icon(inner.replace(/(\d)\.(\d)00\b/g, "$1.$2"));

for (const [rel, body] of Object.entries(files)) {
  const f = path.join(brand, rel);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, body);
}

const png = (src, size, out) =>
  sharp(Buffer.from(src), { density: 384 }).resize(size, size).png().toFile(out);
for (const size of [16, 32])
  await png(files["icon/favicon.svg"], size, path.join(brand, "icon", `favicon-${size}.png`));
for (const size of [180, 512])
  await png(files["icon/app-icon.svg"], size, path.join(brand, "icon", `app-icon-${size}.png`));

// Next.js picks these up by file name.
writeFileSync(path.join(app, "icon.svg"), files["icon/favicon.svg"]);
await png(files["icon/app-icon.svg"], 180, path.join(app, "apple-icon.png"));
console.log(`wrote ${Object.keys(files).length} SVGs and 4 PNGs to ${brand}, plus app icons`);
