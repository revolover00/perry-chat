import { supabase } from "@/integrations/supabase/client";
import { validateUpload, type FileCheck } from "@/lib/security";

const BUCKET = "chat-media";

export class UploadRejected extends Error {
  reason: FileCheck["reason"];
  constructor(reason: FileCheck["reason"]) {
    super("upload rejected");
    this.reason = reason;
  }
}

export async function uploadToBucket(
  authUserId: string,
  file: Blob,
  ext: string,
  prefix = "f",
  kind: "image" | "video" | "audio" | "voice" | "file" = "file",
) {
  const check = validateUpload(file, kind);
  if (!check.ok) throw new UploadRejected(check.reason);

  const path = `${authUserId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  // Store a stable bucket reference; readers mint short-lived signed URLs.
  return { url: `perry-media:${path}`, path };
}

/* ---------- signed url resolution (private bucket) ---------- */

const SIGN_TTL_SECONDS = 60 * 60;
const signedCache = new Map<string, { url: string; expires: number }>();

/** Extracts the bucket-relative path from any stored media reference. */
function bucketPathOf(stored: string): string | null {
  if (stored.startsWith("perry-media:")) return stored.slice("perry-media:".length);
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = stored.indexOf(marker);
  if (i >= 0) return decodeURIComponent(stored.slice(i + marker.length).split("?")[0]);
  const signMarker = `/storage/v1/object/sign/${BUCKET}/`;
  const j = stored.indexOf(signMarker);
  if (j >= 0) return decodeURIComponent(stored.slice(j + signMarker.length).split("?")[0]);
  return null;
}

/**
 * Turns a stored media reference into a usable src.
 * Bucket files get a short-lived signed URL; external URLs (Giphy, Spotify art)
 * are returned only when they use a safe protocol.
 */
export async function resolveMediaUrl(stored: string | null | undefined): Promise<string | null> {
  if (!stored) return null;
  const path = bucketPathOf(stored);
  if (!path) {
    return /^https?:\/\//i.test(stored) ? stored : null;
  }
  const cached = signedCache.get(path);
  if (cached && cached.expires > Date.now() + 60_000) return cached.url;

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGN_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, expires: Date.now() + SIGN_TTL_SECONDS * 1000 });
  return data.signedUrl;
}

/**
 * Warms the signed-url cache and the browser media cache for a batch of
 * stored references, so stories open instantly.
 */
export async function prefetchMedia(
  items: { url: string | null | undefined; type?: string }[],
) {
  if (typeof window === "undefined") return;
  await Promise.all(
    items.slice(0, 12).map(async (it) => {
      if (!it.url) return;
      const src = await resolveMediaUrl(it.url);
      if (!src) return;
      if (it.type === "video") {
        const v = document.createElement("video");
        v.preload = "auto";
        v.muted = true;
        v.src = src;
        v.load();
      } else {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
      }
    }),
  );
}

export function formatLastSeen(iso: string, lang: "en" | "ar"): string {
  const d = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - d);
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === "ar" ? "الآن" : "just now";
  if (m < 60) return lang === "ar" ? `منذ ${m} د` : `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === "ar" ? `منذ ${h} س` : `${h} h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return lang === "ar" ? `منذ ${days} ي` : `${days} d ago`;
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar" : "en", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const DELETED_KEY = "perry-deleted-for-me";
export function getDeletedForMe(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(DELETED_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
export function addDeletedForMe(id: string) {
  const s = getDeletedForMe();
  s.add(id);
  localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(s)));
}