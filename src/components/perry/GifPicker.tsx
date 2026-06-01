import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";

const GIPHY_KEY = "ZqwLoXFZThjz9USO8ZhlExAFiNGbWKcv";

export interface GifItem {
  id: string;
  url: string;       // full gif url for message
  preview: string;   // small preview url for grid
  width: number;
  height: number;
  title: string;
}

function mapResults(data: any): GifItem[] {
  return (data?.data ?? [])
    .map((g: any) => {
      const full = g.images?.downsized_medium || g.images?.original || g.images?.downsized;
      const prev = g.images?.fixed_width_small || g.images?.fixed_width || g.images?.preview_gif || full;
      if (!full?.url || !prev?.url) return null;
      return {
        id: g.id as string,
        url: full.url as string,
        preview: prev.url as string,
        width: Number(prev.width) || 150,
        height: Number(prev.height) || 150,
        title: (g.title as string) || "gif",
      } as GifItem;
    })
    .filter(Boolean) as GifItem[];
}

export function GifPicker({
  onPick,
  lang,
}: {
  onPick: (gif: GifItem) => void;
  lang: "en" | "ar";
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      const q = query.trim();
      setLoading(true);
      const url = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13&lang=${lang}`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=24&rating=pg-13`;
      fetch(url)
        .then((r) => r.json())
        .then((d) => setItems(mapResults(d)))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, lang]);

  return (
    <div className="flex h-[360px] w-[320px] flex-col">
      <div className="relative mb-2 shrink-0">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === "ar" ? "ابحث عن GIF…" : "Search GIFs…"}
          className="h-9 ps-8"
        />
      </div>
      <div className="flex-1 overflow-y-auto rounded-md">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            {lang === "ar" ? "لا توجد نتائج" : "No results"}
          </div>
        ) : (
          <div className="columns-2 gap-1.5 [column-fill:_balance]">
            {items.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onPick(g)}
                className="mb-1.5 block w-full overflow-hidden rounded-md bg-muted transition-transform hover:scale-[1.02] hover:ring-2 hover:ring-primary"
                style={{ aspectRatio: `${g.width} / ${g.height}` }}
                aria-label={g.title}
              >
                <img
                  src={g.preview}
                  alt={g.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-1 shrink-0 text-center text-[10px] text-muted-foreground">
        Powered by GIPHY
      </div>
    </div>
  );
}