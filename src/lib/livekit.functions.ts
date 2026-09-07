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

interface LkProject {
  url: string;
  apiKey: string;
  apiSecret: string;
}

/** Up to 5 LiveKit projects — spreads concurrent-participant limits. */
function projectPool(): LkProject[] {
  const suffixes = ["", "_2", "_3", "_4", "_5"];
  const out: LkProject[] = [];
  for (const s of suffixes) {
    const url = process.env[`LIVEKIT_URL${s}`];
    const apiKey = process.env[`LIVEKIT_API_KEY${s}`];
    const apiSecret = process.env[`LIVEKIT_API_SECRET${s}`];
    if (url && apiKey && apiSecret) out.push({ url, apiKey, apiSecret });
  }
  return out;
}

/** Deterministic room name for a pair of profiles. */
function roomFor(a: string, b: string) {
  return `perry-${[a, b].sort().join("_")}`;
}

/** Stable hash so both peers of a room always land on the same LiveKit project. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const getCallToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<LiveKitGrant> => {
    const pool = projectPool();
    if (!pool.length) throw new Error("Calling is not configured");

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

    const { AccessToken, RoomServiceClient } = await import("livekit-server-sdk");

    // Try projects in a deterministic order (identical for both peers), skipping
    // any whose credentials are rejected so one bad project never breaks a call.
    const start = hash(room) % pool.length;
    let lastError = "no healthy project";
    for (let i = 0; i < pool.length; i++) {
      const project = pool[(start + i) % pool.length]!;
      try {
        const svc = new RoomServiceClient(
          project.url.replace(/^ws/, "http"),
          project.apiKey,
          project.apiSecret,
        );
        await svc.listRooms([room]);
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
        continue;
      }

      const at = new AccessToken(project.apiKey, project.apiSecret, {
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

      return { url: project.url, room, token: await at.toJwt() };
    }

    throw new Error(`Calling is not available: ${lastError}`);
  });
