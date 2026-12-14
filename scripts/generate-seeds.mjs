/**
 * Generates the Skins (Seeds) section of src/styles.css from curated
 * multi-color palettes — NOT single-hue ramps (see handoff §2.6 correction).
 *
 * Each seed has explicit roles: surface (light), surface-dark, primary
 * (per mode), secondary, accent, highlight + semantic danger/success.
 * Everything else (cards, sidebar, bubbles, borders, charts, gradients)
 * is derived from those roles with a single consistent recipe, then
 * contrast-checked (WCAG AA: 4.5:1 body / 3:1 large & UI).
 *
 * Usage: node scripts/generate-seeds.mjs [--check]
 *   --check  exit 1 if styles.css is out of date (for CI)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = join(root, "src/styles.css");

/* ------------------------------------------------------------------ */
/* Color math: sRGB <-> OKLab/OKLCH, mixing, WCAG contrast             */
/* ------------------------------------------------------------------ */

const hex2rgb = (h) => {
  const s = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
const rgb2hex = (rgb) =>
  "#" +
  rgb
    .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function rgbToOklch(hex) {
  const [r, g, b] = hex2rgb(hex).map((c) => lin(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

const oklch = (hex) => {
  const { L, C, H } = rgbToOklch(hex);
  const trim = (n, d) => {
    let s = n.toFixed(d);
    if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s === "" || s === "-" ? "0" : s;
  };
  const c = C < 0.0005 ? "0" : trim(C, 3);
  const h = C < 0.0005 ? "0" : trim(H, 1);
  return `oklch(${trim(L, 3)} ${c} ${h})`;
};

const mix = (a, b, t) => {
  const A = hex2rgb(a);
  const B = hex2rgb(b);
  return rgb2hex(A.map((v, i) => v + (B[i] - v) * t));
};

/** WCAG relative luminance + contrast ratio from hex. */
function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = hex2rgb(hex).map((c) => lin(c / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [l1, l2] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const WHITE = "#FFFFFF";
const INK = "#101014"; // near-black used when white fails on a bright color

/** Ensure 5 distinct chart colors; fills gaps with blends of the palette. */
function dedupeCharts(list) {
  const out = [];
  for (const c of list) {
    if (!out.some((o) => o.toUpperCase() === c.toUpperCase())) out.push(c);
  }
  const fillers = [WHITE, INK];
  let i = 0;
  while (out.length < 5 && i < list.length) {
    const cand = mix(list[i], list[(i + 3) % list.length], 0.5);
    if (!out.some((o) => o.toUpperCase() === cand.toUpperCase())) out.push(cand);
    i++;
    if (i > 40) break;
  }
  while (out.length < 5) out.push(fillers[out.length % 2]);
  return out;
}

/** Pick text color (white or ink) that passes AA on `bg`; report ratio. */
function bestFg(bg, prefer = WHITE) {
  const cw = contrast(prefer, bg);
  const alt = prefer === WHITE ? INK : WHITE;
  const ca = contrast(alt, bg);
  if (cw >= 4.5) return { fg: prefer, ratio: cw };
  if (ca >= 4.5) return { fg: alt, ratio: ca };
  // fall back to whichever is better (handoff: auto-contrast)
  return cw >= ca ? { fg: prefer, ratio: cw } : { fg: alt, ratio: ca };
}

/* ------------------------------------------------------------------ */
/* The 12 curated palettes                                             */
/* ------------------------------------------------------------------ */

const PALETTES = [
  {
    id: "rose",
    // Seed #1 of the new system — the owner's pink/midnight mood board.
    light: { surface: "#FFF7FB", fg: "#1C1119" },
    dark: { surface: "#11151C", fg: "#F6EDF4" },
    primary: { light: "#D6185A", dark: "#E63986" },
    primaryFg: { light: WHITE, dark: "#11151C" }, // neon black-on-magenta
    secondary: "#D6185A",
    accent: "#F590C9",
    highlight: "#F8B7E1",
    danger: "#C1272D",
    success: "#2BB673",
    gradient: ["#E63986", "#F590C9"],
    swatches: ["#F8B7E1", "#E63986", "#11151C"],
  },
  {
    id: "telegram",
    light: { surface: "#F4FAFE", fg: "#0F1B26" },
    dark: { surface: "#0C1622", fg: "#EAF4FB" },
    primary: { light: "#1D74C7", dark: "#2AABEE" },
    primaryFg: { light: WHITE, dark: "#0C1622" },
    secondary: "#1D74C7",
    accent: "#8FD3F4",
    highlight: "#FFC864", // gold breaks the mono-blue
    danger: "#E5484D",
    success: "#22C55E",
    gradient: ["#2AABEE", "#1D74C7"],
    swatches: ["#8FD3F4", "#2AABEE", "#FFC864"],
  },
  {
    id: "emerald",
    light: { surface: "#F2FBF7", fg: "#0E1B15" },
    dark: { surface: "#0B1712", fg: "#E9F6F0" },
    primary: { light: "#0E7C5E", dark: "#19B589" },
    primaryFg: { light: WHITE, dark: "#06120D" },
    secondary: "#0E7C5E",
    accent: "#8FE3C4",
    highlight: "#F2B93B", // jungle gold
    danger: "#E5484D",
    success: "#34D399",
    gradient: ["#19B589", "#F2B93B"],
    swatches: ["#8FE3C4", "#19B589", "#F2B93B"],
  },
  {
    id: "violet",
    light: { surface: "#F8F5FF", fg: "#16101F" },
    dark: { surface: "#12101A", fg: "#F1ECFA" },
    primary: { light: "#5B21B6", dark: "#7C3AED" },
    primaryFg: { light: WHITE, dark: WHITE },
    secondary: "#5B21B6",
    accent: "#C4A9FF",
    highlight: "#FF8A5C", // amethyst + coral
    danger: "#E5484D",
    success: "#34D399",
    gradient: ["#7C3AED", "#FF8A5C"],
    swatches: ["#C4A9FF", "#7C3AED", "#FF8A5C"],
  },
  {
    id: "amber",
    light: { surface: "#FFF9EF", fg: "#1F1710" },
    dark: { surface: "#17120A", fg: "#F7EFE2" },
    primary: { light: "#C77A0F", dark: "#F5A524" },
    primaryFg: { light: WHITE, dark: "#17120A" },
    secondary: "#C77A0F",
    accent: "#FFD79A",
    highlight: "#E05B3C", // desert terracotta
    danger: "#C1272D",
    success: "#2FA36B",
    gradient: ["#F5A524", "#E05B3C"],
    swatches: ["#FFD79A", "#F5A524", "#E05B3C"],
  },
  {
    id: "graphite",
    light: { surface: "#F4F5F7", fg: "#14171B" },
    dark: { surface: "#101214", fg: "#ECEEF0" },
    primary: { light: "#4A5158", dark: "#8A939E" },
    primaryFg: { light: WHITE, dark: "#101214" },
    secondary: "#5A6068",
    accent: "#C9CDD4",
    highlight: "#C6F24E", // acid signal
    danger: "#FF6369",
    success: "#6CE9A6",
    gradient: ["#8A939E", "#C6F24E"],
    swatches: ["#C9CDD4", "#8A939E", "#C6F24E"],
  },
  {
    id: "teal",
    light: { surface: "#EFFBFA", fg: "#0A1B1A" },
    dark: { surface: "#081615", fg: "#E6F5F3" },
    primary: { light: "#0B7A75", dark: "#14B8B0" },
    primaryFg: { light: WHITE, dark: "#04100F" },
    secondary: "#0B7A75",
    accent: "#9BE7E4",
    highlight: "#FF7E67", // lagoon + coral
    danger: "#E5484D",
    success: "#2DD4BF",
    gradient: ["#14B8B0", "#FF7E67"],
    swatches: ["#9BE7E4", "#14B8B0", "#FF7E67"],
  },
  {
    id: "coral",
    light: { surface: "#FFF6F1", fg: "#1F1310" },
    dark: { surface: "#1A110D", fg: "#F9EEE8" },
    primary: { light: "#C24A1C", dark: "#FB7B4B" },
    primaryFg: { light: WHITE, dark: "#1A110D" },
    secondary: "#D2521F",
    accent: "#FFC4A8",
    highlight: "#4FB3E8", // sunset + sky
    danger: "#C93338",
    success: "#30A46C",
    gradient: ["#FB7B4B", "#4FB3E8"],
    swatches: ["#FFC4A8", "#FB7B4B", "#4FB3E8"],
  },
  {
    id: "indigo",
    light: { surface: "#F5F6FF", fg: "#12122B" },
    dark: { surface: "#0E0E1E", fg: "#EDEEFB" },
    primary: { light: "#3A32A8", dark: "#5B5BE6" },
    primaryFg: { light: WHITE, dark: WHITE },
    secondary: "#3A32A8",
    accent: "#B3B9FF",
    highlight: "#F5C542", // deep space gold
    danger: "#E5484D",
    success: "#4ADE80",
    gradient: ["#5B5BE6", "#F5C542"],
    swatches: ["#B3B9FF", "#5B5BE6", "#F5C542"],
  },
  {
    id: "lime",
    light: { surface: "#F7FCEF", fg: "#141B0A" },
    dark: { surface: "#0E1408", fg: "#EFF6E0" },
    primary: { light: "#6E9412", dark: "#A3D830" },
    primaryFg: { light: WHITE, dark: "#0E1408" },
    secondary: "#6E9412",
    accent: "#DDF59A",
    highlight: "#8B5CF6", // acid + violet
    danger: "#E5484D",
    success: "#86EFAC",
    gradient: ["#A3D830", "#8B5CF6"],
    swatches: ["#DDF59A", "#A3D830", "#8B5CF6"],
  },
  {
    id: "ruby",
    light: { surface: "#FFF5F5", fg: "#1F0F11" },
    dark: { surface: "#170E10", fg: "#F9EBEC" },
    primary: { light: "#98131E", dark: "#D42A34" },
    primaryFg: { light: WHITE, dark: WHITE },
    secondary: "#98131E",
    accent: "#FFB3B3",
    highlight: "#F0B429", // casino gold
    danger: "#C1272D",
    success: "#34D399",
    gradient: ["#D42A34", "#F0B429"],
    swatches: ["#FFB3B3", "#E0323C", "#F0B429"],
  },
  {
    id: "magenta",
    light: { surface: "#FFF5FD", fg: "#1D0F1A" },
    dark: { surface: "#150D1A", fg: "#F9ECF6" },
    primary: { light: "#9E1585", dark: "#E23FC0" },
    primaryFg: { light: WHITE, dark: "#150D1A" },
    secondary: "#9E1585",
    accent: "#FFB0EE",
    highlight: "#22D3EE", // synthwave cyan
    danger: "#E5484D",
    success: "#2BE0A8",
    gradient: ["#E23FC0", "#22D3EE"],
    swatches: ["#FFB0EE", "#E23FC0", "#22D3EE"],
  },
];

/* ------------------------------------------------------------------ */
/* Recipe: derive the full token set per mode from the roles           */
/* ------------------------------------------------------------------ */

const warnings = [];

function check(label, ratio, min = 4.5) {
  if (ratio < min) warnings.push(`${label}: ${ratio.toFixed(2)} < ${min}`);
}

function tokens(p, mode) {
  const surface = mode === "light" ? p.light.surface : p.dark.surface;
  const fg = mode === "light" ? p.light.fg : p.dark.fg;
  const primary = p.primary[mode];
  const primaryPick = bestFg(primary, p.primaryFg[mode]);
  check(`${p.id}/${mode}/primary-fg`, primaryPick.ratio);

  const secondaryBg = mix(p.secondary, surface, mode === "light" ? 0.9 : 0.84);
  const accentBg = mix(p.accent, surface, mode === "light" ? 0.86 : 0.76);
  // accent-foreground: walk from the accent hue toward fg until AA on accentBg
  let accentFg = mix(p.accent, fg, 0.55);
  for (let t = 0.55; t <= 1 && contrast(accentFg, accentBg) < 4.5; t += 0.05) {
    accentFg = mix(p.accent, fg, t);
  }
  const accentFgPick = { fg: accentFg, ratio: contrast(accentFg, accentBg) };
  check(`${p.id}/${mode}/accent-fg`, accentFgPick.ratio);
  const highlightBg = mix(p.highlight, surface, mode === "light" ? 0.84 : 0.72);

  const card = mode === "light" ? mix(surface, WHITE, 0.55) : mix(surface, WHITE, 0.07);
  const muted = mode === "light" ? mix(fg, surface, 0.94) : mix(fg, surface, 0.9);
  // muted-foreground: walk from mid-tone toward fg until AA on surface
  let mutedFg = mix(fg, surface, 0.6);
  for (let t = 0.6; t >= 0 && contrast(mutedFg, surface) < 4.5; t -= 0.04) {
    mutedFg = mix(fg, surface, t);
  }
  check(`${p.id}/${mode}/muted-fg`, contrast(mutedFg, surface));
  check(`${p.id}/${mode}/fg`, contrast(fg, surface));

  const border =
    mode === "light" ? mix(fg, surface, 0.88) : mix("#FFFFFF", surface, 0.9);
  const sidebar = mode === "light" ? mix(p.accent, surface, 0.955) : mix(p.accent, surface, 0.93);
  const sidebarAccent = mode === "light" ? mix(p.accent, sidebar, 0.82) : mix(p.accent, sidebar, 0.78);
  const bubbleReceived = mode === "light" ? mix(p.secondary, surface, 0.92) : mix(p.secondary, surface, 0.85);
  const dangerBg = p.danger;
  const dangerPick = bestFg(dangerBg, WHITE);
  check(`${p.id}/${mode}/danger-fg`, dangerPick.ratio);
  const successBg = p.success;
  const successPick = bestFg(successBg, WHITE);
  // online dots are UI (3:1 ok) — only warn softly
  if (successPick.ratio < 3) warnings.push(`${p.id}/${mode}/success-fg: ${successPick.ratio.toFixed(2)} < 3`);

  const primaryGlow = mix(primary, WHITE, mode === "light" ? 0.25 : 0.3);
  const shadowTint = mode === "light" ? mix(fg, surface, 0.75) : "#000000";

  const [gA, gB] = p.gradient;

  return {
    surface,
    fg,
    card,
    cardFg: fg,
    primary,
    primaryFg: primaryPick.fg,
    primaryGlow,
    secondary: secondaryBg,
    secondaryFg: fg,
    muted,
    mutedFg,
    accent: accentBg,
    accentFg: accentFgPick.fg,
    highlight: highlightBg,
    danger: dangerBg,
    dangerFg: dangerPick.fg,
    success: successBg,
    successFg: successPick.fg,
    border,
    input: mode === "light" ? mix(fg, surface, 0.85) : mix("#FFFFFF", surface, 0.86),
    ring: primary,
    bubbleSent: primary,
    bubbleSentFg: primaryPick.fg,
    bubbleReceived,
    bubbleReceivedFg: fg,
    sidebar,
    sidebarFg: fg,
    sidebarPrimary: primary,
    sidebarPrimaryFg: primaryPick.fg,
    sidebarAccent,
    sidebarAccentFg: accentFgPick.fg,
    sidebarBorder: border,
    sidebarRing: primary,
    gradient: `linear-gradient(135deg, ${oklch(gA)}, ${oklch(gB)})`,
    shadowSoft:
      mode === "light"
        ? `0 1px 2px ${oklch(shadowTint)} / 0.06, 0 8px 24px ${oklch(shadowTint)} / 0.04`
        : `0 1px 2px oklch(0 0 0 / 0.4), 0 8px 24px oklch(0 0 0 / 0.3)`,
    charts: dedupeCharts([p.primary[mode], p.secondary, p.accent, p.highlight, p.success]),
    surfaceRole: p.light.surface,
    surfaceDarkRole: p.dark.surface,
    highlightRole: p.highlight,
  };
}

function block(p, mode) {
  const t = tokens(p, mode);
  const sel = mode === "light" ? `html[data-skin="${p.id}"]` : `html.dark[data-skin="${p.id}"]`;
  const v = (name, val) => `  --${name}: ${val};`;
  const lines = [
    sel + " {",
    "  /* roles: surface=" + t.surfaceRole + " surface-dark=" + t.surfaceDarkRole,
    "     primary=" + p.primary.light + "/" + p.primary.dark + " secondary=" + p.secondary,
    "     accent=" + p.accent + " highlight=" + t.highlightRole,
    "     danger=" + p.danger + " success=" + p.success + " */",
    v("surface", oklch(t.surfaceRole)),
    v("surface-dark", oklch(t.surfaceDarkRole)),
    v("highlight", oklch(t.highlightRole)),
    v("background", oklch(t.surface)),
    v("foreground", oklch(t.fg)),
    v("card", oklch(t.card)),
    v("card-foreground", oklch(t.cardFg)),
    v("popover", oklch(t.card)),
    v("popover-foreground", oklch(t.cardFg)),
    v("primary", oklch(t.primary)),
    v("primary-foreground", oklch(t.primaryFg)),
    v("primary-glow", oklch(t.primaryGlow)),
    v("secondary", oklch(t.secondary)),
    v("secondary-foreground", oklch(t.secondaryFg)),
    v("muted", oklch(t.muted)),
    v("muted-foreground", oklch(t.mutedFg)),
    v("accent", oklch(t.accent)),
    v("accent-foreground", oklch(t.accentFg)),
    v("destructive", oklch(t.danger)),
    v("destructive-foreground", oklch(t.dangerFg)),
    v("border", oklch(t.border)),
    v("input", oklch(t.input)),
    v("ring", oklch(t.ring)),
    v("bubble-sent", oklch(t.bubbleSent)),
    v("bubble-sent-foreground", oklch(t.bubbleSentFg)),
    v("bubble-received", oklch(t.bubbleReceived)),
    v("bubble-received-foreground", oklch(t.bubbleReceivedFg)),
    v("online", oklch(t.success)),
    v("sidebar", oklch(t.sidebar)),
    v("sidebar-foreground", oklch(t.sidebarFg)),
    v("sidebar-primary", oklch(t.sidebarPrimary)),
    v("sidebar-primary-foreground", oklch(t.sidebarPrimaryFg)),
    v("sidebar-accent", oklch(t.sidebarAccent)),
    v("sidebar-accent-foreground", oklch(t.sidebarAccentFg)),
    v("sidebar-border", oklch(t.sidebarBorder)),
    v("sidebar-ring", oklch(t.sidebarRing)),
    v("gradient-primary", t.gradient),
    v("shadow-soft", t.shadowSoft),
    ...t.charts.map((c, i) => v(`chart-${i + 1}`, oklch(c))),
    "}",
  ];
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Assemble + splice into styles.css                                   */
/* ------------------------------------------------------------------ */

const header = `/* ==========================================================
 * Skins (Seeds) — applied via <html data-skin="..."> (+ .dark)
 * Curated MULTI-COLOR palettes (handoff §2.6 correction): every seed
 * declares roles surface / surface-dark / primary / secondary /
 * accent / highlight + semantic danger & success, light and dark.
 * Generated by scripts/generate-seeds.mjs — edit palettes there,
 * never by hand. Contrast-checked (WCAG AA) at generation time.
 * ========================================================== */`;

const body = PALETTES.map((p) => [block(p, "light"), block(p, "dark")].join("\n")).join("\n\n");

const generated = `${header}\n\n${body}\n`;

const css = readFileSync(cssPath, "utf8");
const startMarker = "/* ==========================================================\n * Skins (Seeds)";
const endMarker = "/* Skin-aware authentication surfaces and motion. */";
const start = css.indexOf(startMarker);
const end = css.indexOf(endMarker);
if (start < 0 || end < 0 || end < start) {
  console.error("markers not found in styles.css");
  process.exit(2);
}
const next = css.slice(0, start) + generated + "\n" + css.slice(end);

if (process.argv.includes("--check")) {
  if (next !== css) {
    console.error("styles.css skins section is out of date — run: node scripts/generate-seeds.mjs");
    process.exit(1);
  }
  console.log("skins section up to date");
} else {
  writeFileSync(cssPath, next);
  console.log(`wrote ${PALETTES.length} seeds × 2 modes to src/styles.css`);
}

if (warnings.length) {
  console.log("\ncontrast warnings:");
  for (const w of warnings) console.log("  ! " + w);
  process.exit(process.argv.includes("--check") ? 1 : 0);
} else {
  console.log("all contrast checks passed (AA)");
}
