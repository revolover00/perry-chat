import { useState } from "react";
import { Play, Music } from "lucide-react";
import { spotifyEmbedUrl } from "@/lib/spotify";
import { cn } from "@/lib/utils";

interface Props {
  url: string;
  title?: string | null;
  artist?: string | null;
  image?: string | null;
  compact?: boolean;
}

export function SpotifyCard({ url, title, artist, image, compact }: Props) {
  const [playing, setPlaying] = useState(false);
  const embed = spotifyEmbedUrl(url);
  if (!embed) return null;

  if (playing) {
    return (
      <iframe
        title="Spotify player"
        src={embed + "&autoplay=1"}
        width="100%"
        height={compact ? 80 : 152}
        frameBorder={0}
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
        loading="lazy"
        className="rounded-2xl"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className={cn(
        "group flex w-full items-center gap-3 rounded-2xl bg-[oklch(0.18_0.04_160)] p-3 text-start text-white shadow-sm transition hover:shadow-md",
      )}
    >
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-black/40">
        {image ? (
          <img src={image} alt={title || ""} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Music className="h-6 w-6 text-white/70" />
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
          <Play className="h-5 w-5 fill-white text-white" />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[oklch(0.78_0.18_150)]">
          <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current" aria-hidden>
            <path d="M12 0a12 12 0 100 24 12 12 0 000-24zm5.5 17.3a.75.75 0 01-1 .25c-2.8-1.7-6.3-2.1-10.4-1.2a.75.75 0 11-.3-1.5c4.5-.9 8.3-.4 11.4 1.5.4.2.5.6.3 1zm1.5-3.2a.94.94 0 01-1.3.3c-3.2-2-8.1-2.5-11.9-1.4a.94.94 0 11-.5-1.8c4.3-1.3 9.7-.7 13.4 1.5.4.3.5.9.3 1.4zm.1-3.4c-3.8-2.3-10.2-2.5-13.9-1.4a1.1 1.1 0 01-.7-2.1c4.2-1.3 11.2-1 15.6 1.6a1.1 1.1 0 01-1 2z" />
          </svg>
          Spotify
        </div>
        <div className="truncate text-sm font-semibold">{title || "Track"}</div>
        {artist && <div className="truncate text-xs text-white/70">{artist}</div>}
      </div>
      <Play className="h-5 w-5 fill-[oklch(0.78_0.18_150)] text-[oklch(0.78_0.18_150)]" />
    </button>
  );
}
