import { defineTool } from "@lovable.dev/mcp-js";
import { myProfileId } from "../supabase";

export default defineTool({
  name: "list_friends",
  title: "List friends",
  description: "List the signed-in user's accepted friends with their profile ids and usernames.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated())
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { sb, meId } = await myProfileId(ctx);
    if (!meId) return { content: [{ type: "text", text: "No profile found" }], isError: true };
    const { data: fr, error } = await sb
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${meId},addressee_id.eq.${meId}`);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const ids = (fr ?? []).map((f) => (f.requester_id === meId ? f.addressee_id : f.requester_id));
    if (ids.length === 0)
      return {
        content: [{ type: "text", text: "No friends yet." }],
        structuredContent: { friends: [] },
      };
    const { data: profs } = await sb
      .from("profiles")
      .select("id, full_name, username, is_online, last_seen")
      .in("id", ids);
    const friends = (profs ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      username: p.username,
      is_online: p.is_online,
      last_seen: p.last_seen,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(friends) }],
      structuredContent: { friends },
    };
  },
});
