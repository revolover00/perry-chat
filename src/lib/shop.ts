/** Static cosmetics catalog (Phase 2 · shop). Prices in coins. */

export interface ShopItem {
  id: string;
  price: number;
  en: string;
  ar: string;
  color: string;
  /** Which shop tab the item belongs to. Decos equip to equipped_frame (animated overlays). */
  kind: "frame" | "deco" | "nameplate";
}

export const SHOP_ITEMS: ShopItem[] = [
  // ── Frames (static rings) ──────────────────────────────────────────
  {
    id: "frame_rose",
    price: 50,
    en: "Rose Frame",
    ar: "إطار وردي",
    color: "#f472b6",
    kind: "frame",
  },
  {
    id: "frame_sky",
    price: 70,
    en: "Sky Frame",
    ar: "إطار سماوي",
    color: "#38bdf8",
    kind: "frame",
  },
  {
    id: "frame_violet",
    price: 90,
    en: "Violet Frame",
    ar: "إطار بنفسجي",
    color: "#a78bfa",
    kind: "frame",
  },
  {
    id: "frame_emerald",
    price: 110,
    en: "Emerald Frame",
    ar: "إطار زمردي",
    color: "#34d399",
    kind: "frame",
  },
  {
    id: "frame_ocean",
    price: 130,
    en: "Ocean Frame",
    ar: "إطار محيطي",
    color: "#22d3ee",
    kind: "frame",
  },
  {
    id: "frame_gold",
    price: 150,
    en: "Gold Frame",
    ar: "إطار ذهبي",
    color: "#f5c518",
    kind: "frame",
  },
  {
    id: "frame_cherry",
    price: 160,
    en: "Cherry Frame",
    ar: "إطار كرزي",
    color: "#fb7185",
    kind: "frame",
  },
  {
    id: "frame_flame",
    price: 200,
    en: "Flame Frame",
    ar: "إطار ناري",
    color: "#fb923c",
    kind: "frame",
  },
  {
    id: "frame_arctic",
    price: 230,
    en: "Arctic Frame",
    ar: "إطار قطبي",
    color: "#e2e8f0",
    kind: "frame",
  },

  // ── Avatar decorations (animated, Nitro-style) ─────────────────────
  {
    id: "deco_orbit",
    price: 150,
    en: "Sparkle Orbit",
    ar: "مدار لامع",
    color: "#fbbf24",
    kind: "deco",
  },
  {
    id: "deco_hearts",
    price: 170,
    en: "Floating Hearts",
    ar: "قلوب طائرة",
    color: "#fb7185",
    kind: "deco",
  },
  {
    id: "deco_nitro",
    price: 180,
    en: "Nitro Ring",
    ar: "حلقة نايترو",
    color: "#5865f2",
    kind: "deco",
  },
  {
    id: "deco_flame",
    price: 200,
    en: "Flame Crown",
    ar: "تاج ناري",
    color: "#f97316",
    kind: "deco",
  },
  {
    id: "deco_galaxy",
    price: 220,
    en: "Galaxy Dust",
    ar: "غبار المجرة",
    color: "#a78bfa",
    kind: "deco",
  },
  {
    id: "deco_jet",
    price: 250,
    en: "Jet Ring",
    ar: "حلقة الصاروخ",
    color: "#38bdf8",
    kind: "deco",
  },

  // ── Nameplates (gradient pill behind display names) ────────────────
  {
    id: "np_blurple",
    price: 120,
    en: "Blurple Nameplate",
    ar: "لوحة بنفسجية",
    color: "#5865f2",
    kind: "nameplate",
  },
  {
    id: "np_forest",
    price: 120,
    en: "Forest Nameplate",
    ar: "لوحة غابات",
    color: "#11998e",
    kind: "nameplate",
  },
  {
    id: "np_ice",
    price: 120,
    en: "Ice Nameplate",
    ar: "لوحة جليدية",
    color: "#4facfe",
    kind: "nameplate",
  },
  {
    id: "np_gold",
    price: 140,
    en: "Gold Nameplate",
    ar: "لوحة ذهبية",
    color: "#f0b232",
    kind: "nameplate",
  },
  {
    id: "np_sunset",
    price: 140,
    en: "Sunset Nameplate",
    ar: "لوحة الغروب",
    color: "#ff512f",
    kind: "nameplate",
  },
];

/** Gradient used for a nameplate (falls back to a solid tint). */
export function nameplateStyle(itemId: string | null | undefined): string | null {
  if (!itemId?.startsWith("np_")) return null;
  switch (itemId) {
    case "np_blurple":
      return "linear-gradient(120deg, #5865f2, #eb459e)";
    case "np_forest":
      return "linear-gradient(120deg, #11998e, #38ef7d)";
    case "np_ice":
      return "linear-gradient(120deg, #4facfe, #00f2fe)";
    case "np_gold":
      return "linear-gradient(120deg, #f0b232, #e67e22)";
    case "np_sunset":
      return "linear-gradient(120deg, #ff512f, #dd2476)";
    default:
      return null;
  }
}

export function frameColor(itemId: string | null | undefined): string | null {
  if (!itemId) return null;
  // Animated decos render as overlays, not colored rings.
  if (itemId.startsWith("deco_")) return null;
  return SHOP_ITEMS.find((i) => i.id === itemId)?.color ?? null;
}

export function isDeco(itemId: string | null | undefined): boolean {
  return !!itemId?.startsWith("deco_");
}
