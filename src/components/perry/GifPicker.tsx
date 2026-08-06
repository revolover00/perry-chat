import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";
import { searchGifs, type GifItem } from "@/lib/giphy.functions";

export type { GifItem };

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
  const fetchGifs = useServerFn(searchGifs);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      const q = query.trim();
      setLoading(true);
      fetchGifs({ data: { query: q, lang } })
        .then((d) => setItems(d))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, lang, fetchGifs]);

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