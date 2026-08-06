import { createServerFn } from "@tanstack/react-start";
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

export const searchGifs = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<GifItem[]> => {
    const key = process.env["GIPHY_API_KEY"];
    if (!key) return [];

    const q = data.query;
    const url = q
      ? `https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13&lang=${data.lang}`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${key}&limit=24&rating=pg-13`;

    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const json: any = await res.json();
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
    } catch {
      return [];
    }
  });