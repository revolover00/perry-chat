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
const SIGN_STORE_KEY = "perry-signed-urls-v1";
const signedCache = new Map<string, { url: string; expires: number }>();

/** Local (device) cache lifetime for story/chat media blobs. */
export const MEDIA_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MEDIA_CACHE_NAME = "perry-media-cache-v1";
const CACHED_AT_HEADER = "x-perry-cached-at";
const objectUrlCache = new Map<string, { url: string; expires: number }>();

/* Signed URLs survive reloads through localStorage, so a returning user
   skips a round-trip per media item. */
function loadSignedStore() {
  if (typeof window === "undefined" || signedCache.size) return;
  try {
    const raw = JSON.parse(localStorage.getItem(SIGN_STORE_KEY) || "{}") as Record<
      string,
      { url: string; expires: number }
    >;
    Object.entries(raw).forEach(([k, v]) => {
      if (v?.expires > Date.now() + 60_000) signedCache.set(k, v);
    });
  } catch {
    /* ignore */
  }
}

function persistSignedStore() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SIGN_STORE_KEY, JSON.stringify(Object.fromEntries(signedCache)));
  } catch {
    /* quota — cache stays in memory only */
  }
}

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
  loadSignedStore();
  const path = bucketPathOf(stored);
  if (!path) {
    return /^https?:\/\//i.test(stored) ? stored : null;
  }
  const cached = signedCache.get(path);
  if (cached && cached.expires > Date.now() + 60_000) return cached.url;

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGN_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, expires: Date.now() + SIGN_TTL_SECONDS * 1000 });
  persistSignedStore();
  return data.signedUrl;
}

/**
 * Resolves media through an on-device Cache Storage layer with an explicit
 * TTL, so repeat views load from disk instead of the network.
 * Falls back to the plain signed URL whenever caching isn't available.
 */
export async function getCachedMediaUrl(
  stored: string | null | undefined,
  ttlMs = MEDIA_CACHE_TTL_MS,
): Promise<string | null> {
  if (!stored) return null;
  const key = bucketPathOf(stored) ?? stored;
  const hit = objectUrlCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;

  const signed = await resolveMediaUrl(stored);
  if (!signed) return null;
  if (typeof window === "undefined" || typeof caches === "undefined") return signed;

  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const request = new Request(`https://perry.local/media/${encodeURIComponent(key)}`);
    let res = await cache.match(request);
    const cachedAt = res ? Number(res.headers.get(CACHED_AT_HEADER) ?? 0) : 0;
    if (!res || Date.now() - cachedAt > ttlMs) {
      const net = await fetch(signed);
      if (!net.ok) return signed;
      const buf = await net.arrayBuffer();
      res = new Response(buf, {
        headers: {
          "content-type": net.headers.get("content-type") ?? "application/octet-stream",
          [CACHED_AT_HEADER]: String(Date.now()),
        },
      });
      await cache.put(request, res.clone());
    }
    const objectUrl = URL.createObjectURL(await res.blob());
    objectUrlCache.set(key, { url: objectUrl, expires: Date.now() + ttlMs });
    return objectUrl;
  } catch {
    return signed;
  }
}

/** Drops device-cached media whose TTL has elapsed. */
export async function purgeExpiredMediaCache(ttlMs = MEDIA_CACHE_TTL_MS) {
  if (typeof window === "undefined" || typeof caches === "undefined") return;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const keys = await cache.keys();
    await Promise.all(
      keys.map(async (req) => {
        const res = await cache.match(req);
        const at = Number(res?.headers.get(CACHED_AT_HEADER) ?? 0);
        if (!res || Date.now() - at > ttlMs) await cache.delete(req);
      }),
    );
  } catch {
    /* ignore */
  }
  objectUrlCache.forEach((v, k) => {
    if (v.expires <= Date.now()) {
      URL.revokeObjectURL(v.url);
      objectUrlCache.delete(k);
    }
  });
}

/**
 * Warms the device cache for a batch of stored references, so stories open
 * instantly and re-viewing them costs no data.
 */
export async function prefetchMedia(
  items: { url: string | null | undefined; type?: string }[],
) {
  if (typeof window === "undefined") return;
  await Promise.all(
    items.slice(0, 12).map(async (it) => {
      if (!it.url) return;
      const src = await getCachedMediaUrl(it.url);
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