import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const inputSchema = z.object({
  peerId: z.string().uuid(),
  kind: z.enum(["audio", "video"]).default("audio"),
});

export interface LiveKitGrant {
  url: string;
  token: string;
  room: string;
}

/** Deterministic room name for a pair of profiles. */
function roomFor(a: string, b: string) {
  return `perry-${[a, b].sort().join("_")}`;
}

export const getCallToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<LiveKitGrant> => {
    const url = process.env["LIVEKIT_URL"];
    const apiKey = process.env["LIVEKIT_API_KEY"];
    const apiSecret = process.env["LIVEKIT_API_SECRET"];
    if (!url || !apiKey || !apiSecret) throw new Error("Calling is not configured");

    // Resolve caller profile
    const { data: me, error } = await context.supabase
      .from("profiles")
      .select("id, full_name")
      .eq("auth_user_id", context.userId)
      .maybeSingle();
    if (error || !me) throw new Error("Profile not found");
    if (me.id === data.peerId) throw new Error("Cannot call yourself");

    // Only friends who are not blocked may call each other
    const [{ data: friends }, { data: blocked }] = await Promise.all([
      context.supabase.rpc("are_friends", { a: me.id, b: data.peerId }),
      context.supabase.rpc("is_blocked_between", { a: me.id, b: data.peerId }),
    ]);
    if (blocked === true || friends !== true) throw new Error("Not allowed");

    const room = roomFor(me.id, data.peerId);
    const { AccessToken } = await import("livekit-server-sdk");
    const at = new AccessToken(apiKey, apiSecret, {
      identity: me.id,
      name: me.full_name ?? undefined,
      ttl: 60 * 60,
    });
    at.addGrant({
      room,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return { url, room, token: await at.toJwt() };
  });
