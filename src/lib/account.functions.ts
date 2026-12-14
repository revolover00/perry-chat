import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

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

/** Issues one-time recovery codes only for the authenticated account. */
export const issueRecoveryCodes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({}).parse(data))
  .handler(async ({ context }) => {
    const authUserId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("auth_user_id", authUserId);
    if ((count ?? 0) > 0) return { codes: [] as string[] };

    const codes = Array.from({ length: 10 }, makeCode);
    const rows = await Promise.all(
      codes.map(async (c) => ({
        auth_user_id: authUserId,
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
        username: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9_]{3,24}$/),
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
      .update({ used_at: new Date().toISOString() })
      .eq("auth_user_id", authUserId)
      .eq("code_hash", hash)
      .is("used_at", null)
      .select("id")
      .maybeSingle();
    if (!row) return { ok: false };

    const { error } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
      password: data.newPassword,
    });
    if (error) return { ok: false };

    return { ok: true };
  });
