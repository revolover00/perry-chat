/** Static cosmetics catalog (Phase 2 · shop). Prices in coins. */

export interface ShopItem {
  id: string;
  price: number;
  en: string;
  ar: string;
  color: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: "frame_rose", price: 50, en: "Rose Frame", ar: "إطار وردي", color: "#f472b6" },
  { id: "frame_sky", price: 70, en: "Sky Frame", ar: "إطار سماوي", color: "#38bdf8" },
  { id: "frame_violet", price: 90, en: "Violet Frame", ar: "إطار بنفسجي", color: "#a78bfa" },
  { id: "frame_emerald", price: 110, en: "Emerald Frame", ar: "إطار زمردي", color: "#34d399" },
  { id: "frame_gold", price: 150, en: "Gold Frame", ar: "إطار ذهبي", color: "#f5c518" },
  { id: "frame_flame", price: 200, en: "Flame Frame", ar: "إطار ناري", color: "#fb923c" },
  { id: "frame_ocean", price: 130, en: "Ocean Frame", ar: "إطار محيطي", color: "#22d3ee" },
  { id: "frame_cherry", price: 160, en: "Cherry Frame", ar: "إطار كرزي", color: "#fb7185" },
  { id: "frame_arctic", price: 230, en: "Arctic Frame", ar: "إطار قطبي", color: "#e2e8f0" },
];

export function frameColor(itemId: string | null | undefined): string | null {
  if (!itemId) return null;
  return SHOP_ITEMS.find((i) => i.id === itemId)?.color ?? null;
}
