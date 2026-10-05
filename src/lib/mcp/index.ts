import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listFriends from "./tools/list-friends";
import getMessages from "./tools/get-messages";
import sendMessage from "./tools/send-message";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "perry-chat-your-bilingual-connection",
  title: "Perry Chat: Your Bilingual Connection",
  version: "0.1.0",
  instructions:
    "Tools for Perry Chat, acting as the signed-in user. Use `list_friends` to find friend ids, `get_messages` to read a conversation, and `send_message` to reply.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listFriends, getMessages, sendMessage],
});
