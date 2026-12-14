import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { myProfileId } from "../supabase";

export default defineTool({
  name: "get_messages",
  title: "Get messages",
  description: "Read the most recent messages between the signed-in user and a friend.",
  inputSchema: {
    friend_id: z.string().uuid().describe("Profile id of the friend (from list_friends)."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .default(30)
      .describe("How many recent messages to return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ friend_id, limit }, ctx) => {
    if (!ctx.isAuthenticated())
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { sb, meId } = await myProfileId(ctx);
    if (!meId) return { content: [{ type: "text", text: "No profile found" }], isError: true };
    const { data, error } = await sb
      .from("messages")
      .select("id, sender_id, content, message_type, created_at, is_read, deleted_for_everyone")
      .or(
        `and(sender_id.eq.${meId},receiver_id.eq.${friend_id}),and(sender_id.eq.${friend_id},receiver_id.eq.${meId})`,
      )
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const messages = (data ?? []).reverse().map((m) => ({
      id: m.id,
      from_me: m.sender_id === meId,
      type: m.message_type,
      content: m.deleted_for_everyone ? "[deleted]" : m.content,
      created_at: m.created_at,
      is_read: m.is_read,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(messages) }],
      structuredContent: { messages },
    };
  },
});
