import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { myProfileId } from "../supabase";

export default defineTool({
  name: "send_message",
  title: "Send message",
  description: "Send a text message from the signed-in user to a friend.",
  inputSchema: {
    friend_id: z.string().uuid().describe("Profile id of the friend (from list_friends)."),
    text: z.string().trim().min(1).max(4000).describe("Message text."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async ({ friend_id, text }, ctx) => {
    if (!ctx.isAuthenticated())
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { sb, meId } = await myProfileId(ctx);
    if (!meId) return { content: [{ type: "text", text: "No profile found" }], isError: true };
    const { data, error } = await sb
      .from("messages")
      .insert({ sender_id: meId, receiver_id: friend_id, content: text, message_type: "text" })
      .select("id, created_at")
      .single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Sent (id ${data.id}).` }],
      structuredContent: { id: data.id, created_at: data.created_at },
    };
  },
});
