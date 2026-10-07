import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/chat/")({
  component: () => null,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://perry-chat.vercel.app/chat" },
    ],
    links: [{ rel: "canonical", href: "https://perry-chat.vercel.app/chat" }],
  }),
});
