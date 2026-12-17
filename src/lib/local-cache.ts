/**
 * localStorage-backed message cache so chats paint instantly on reload and
 * survive offline/failed fetches (the "local storage for everything" ask:
 * chats are persisted here; images go through the on-device Cache API in
 * `media-helpers.getCachedMediaUrl`).
 *
 * Scope key: `perry-cache-msgs:<profileId>:<dm|group>:<chatId>` — DM uses
 * `"all"` because the DM loader fetches every conversation in one query.
 * Optimistic `tmp-*` messages are never persisted; each scope keeps at most
 * the newest CAP rows so storage stays bounded.
 */

const PREFIX = "perry-cache-msgs:";
const CAP = 300;

export type CacheKind = "dm" | "group";

function cacheKey(uid: string, kind: CacheKind, id: string): string {
  return `${PREFIX}${uid}:${kind}:${id}`;
}

/** Reads a previously persisted message list (empty array on any failure). */
export function loadCachedMessages<T>(uid: string, kind: CacheKind, id: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(cacheKey(uid, kind, id));
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as T[]) : [];
  } catch {
    return [];
  }
}

/** Persists a message list, dropping optimistic rows and capping size. */
export function saveCachedMessages<T extends { id: string }>(
  uid: string,
  kind: CacheKind,
  id: string,
  msgs: readonly T[],
): void {
  if (typeof window === "undefined") return;
  try {
    const slim = msgs.filter((m) => !m.id.startsWith("tmp-")).slice(-CAP);
    window.localStorage.setItem(cacheKey(uid, kind, id), JSON.stringify(slim));
  } catch {
    // Quota exceeded / private mode — the cache is best-effort only.
  }
}
