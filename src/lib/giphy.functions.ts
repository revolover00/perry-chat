import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const inputSchema = z.object({
  query: z.string().trim().max(60).default(""),
  lang: z.enum(["en", "ar"]).default("en"),
});

export interface GifItem {
  id: string;
  url: string;
  preview: string;
  width: number;
  height: number;
  title: string;
}

/** All configured GIPHY keys (pool of up to 5) — raises the shared rate limit. */
function keyPool(): string[] {
  const names = [
    "GIPHY_API_KEY",
    "GIPHY_API_KEY_2",
    "GIPHY_API_KEY_3",
    "GIPHY_API_KEY_4",
    "GIPHY_API_KEY_5",
  ];
  const keys = names.map((n) => process.env[n]).filter((v): v is string => !!v && v.length > 8);
  return Array.from(new Set(keys));
}

/** Rotates the starting key per request so load spreads evenly across the pool. */
let cursor = 0;

function mapItems(json: any): GifItem[] {
  return (json?.data ?? [])
    .map((g: any): GifItem | null => {
      const full = g.images?.downsized_medium || g.images?.original || g.images?.downsized;
      const prev = g.images?.fixed_width_small || g.images?.fixed_width || full;
      if (!full?.url || !prev?.url) return null;
      if (!/^https:\/\/[a-z0-9.-]*giphy\.com\//i.test(full.url)) return null;
      return {
        id: String(g.id),
        url: String(full.url),
        preview: String(prev.url),
        width: Number(prev.width) || 150,
        height: Number(prev.height) || 150,
        title: String(g.title || "gif").slice(0, 80),
      };
    })
    .filter(Boolean) as GifItem[];
}

export const searchGifs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<GifItem[]> => {
    const pool = keyPool();
    if (!pool.length) return [];

    const q = data.query;
    const start = cursor++ % pool.length;

    for (let i = 0; i < pool.length; i++) {
      const key = pool[(start + i) % pool.length]!;
      const url = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13&lang=${data.lang}`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${key}&limit=24&rating=pg-13`;
      try {
        const res = await fetch(url);
        // 429 (rate limited) / 403 (quota) → try the next key in the pool
        if (res.status === 429 || res.status === 403 || res.status === 401) continue;
        if (!res.ok) continue;
        const items = mapItems(await res.json());
        if (items.length || !q) return items;
        return items;
      } catch {
        continue;
      }
    }
    return [];
  });
