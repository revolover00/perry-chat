import { supabase } from "@/integrations/supabase/client";

const BUCKET = "chat-media";

export async function uploadToBucket(authUserId: string, file: Blob, ext: string, prefix = "f") {
  const path = `${authUserId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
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