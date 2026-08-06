import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const MAX_FAILED = 5;
const WINDOW_MINUTES = 15;

const identifierSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(3).max(64),
});

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const raw = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

/** Returns whether a sign-in attempt is currently allowed for this username. */
export const checkLoginAllowed = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => identifierSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("auth_attempts")
      .select("id", { count: "exact", head: true })
      .eq("identifier", data.identifier)
      .eq("success", false)
      .gt("created_at", since);
    return { allowed: (count ?? 0) < MAX_FAILED, retryInMinutes: WINDOW_MINUTES };
  });

/** Records the outcome of a sign-in attempt. */
export const recordLoginAttempt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    identifierSchema.extend({ success: z.boolean() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.success) {
      await supabaseAdmin.from("auth_attempts").delete().eq("identifier", data.identifier);
      return { ok: true };
    }
    await supabaseAdmin
      .from("auth_attempts")
      .insert({ identifier: data.identifier, success: false });
    return { ok: true };
  });

/** Issues 10 one-time recovery codes for the signed-in user (shown once). */
export const issueRecoveryCodes = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ authUserId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Only issue when the account has none yet — prevents anonymous rotation abuse.
    const { count } = await supabaseAdmin
      .from("recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("auth_user_id", data.authUserId);
    if ((count ?? 0) > 0) return { codes: [] as string[] };

    const codes = Array.from({ length: 10 }, makeCode);
    const rows = await Promise.all(
      codes.map(async (c) => ({
        auth_user_id: data.authUserId,
        code_hash: await sha256(c),
      })),
    );
    const { error } = await supabaseAdmin.from("recovery_codes").insert(rows);
    if (error) return { codes: [] as string[] };
    return { codes };
  });

/** Resets a password using a valid, unused recovery code. */
export const resetWithRecoveryCode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/),
        code: z.string().trim().toUpperCase().min(6).max(12),
        newPassword: z.string().min(10).max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("auth_user_id")
      .eq("username", data.username)
      .maybeSingle();

    const authUserId = profile?.auth_user_id;
    if (!authUserId) return { ok: false };

    const hash = await sha256(data.code);
    const { data: row } = await supabaseAdmin
      .from("recovery_codes")
      .select("id")
      .eq("auth_user_id", authUserId)
      .eq("code_hash", hash)
      .is("used_at", null)
      .maybeSingle();
    if (!row) return { ok: false };

    const { error } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
      password: data.newPassword,
    });
    if (error) return { ok: false };

    await supabaseAdmin
      .from("recovery_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("id", row.id);
    return { ok: true };
  });