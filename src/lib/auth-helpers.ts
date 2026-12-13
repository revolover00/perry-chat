import { supabase } from "@/integrations/supabase/client";

/** Username-based auth: synthesize an email under a fake domain. */
export function usernameToEmail(username: string) {
  return `${username.toLowerCase().trim()}@perry.local`;
}

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/i;

export async function getMyProfile() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("auth_user_id", auth.user.id)
    .maybeSingle();
  return data;
}

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Deterministic avatar color (oklch hue from name). */
export function avatarHue(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % 360;
}
