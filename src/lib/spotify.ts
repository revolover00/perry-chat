export function parseSpotifyTrackId(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    if (!u.hostname.includes("spotify.com")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) => p === "track");
    if (idx === -1 || !parts[idx + 1]) return null;
    return parts[idx + 1].split("?")[0];
  } catch {
    return null;
  }
}

export interface SpotifyMeta {
  title: string;
  artist: string;
  image: string;
}

export async function fetchSpotifyMeta(url: string): Promise<SpotifyMeta | null> {
  const id = parseSpotifyTrackId(url);
  if (!id) return null;
  const canon = `https://open.spotify.com/track/${id}`;
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(canon)}`);
    if (!res.ok) return null;
    const json = await res.json();
    return {
      title: json.title || "Untitled",
      artist: json.author_name || "",
      image: json.thumbnail_url || "",
    };
  } catch {
    return null;
  }
}

export function spotifyEmbedUrl(url: string): string | null {
  const id = parseSpotifyTrackId(url);
  return id ? `https://open.spotify.com/embed/track/${id}?utm_source=oembed` : null;
}