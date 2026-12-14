import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/chat/")({
  component: () => null,
  head: () => ({
    meta: [
      { title: "Conversations — Perry" },
      {
        name: "description",
        content: "Sign in to Perry to open your conversations, groups and stories.",
      },
      { property: "og:title", content: "Conversations — Perry" },
      {
        property: "og:description",
        content: "Sign in to Perry to open your conversations, groups and stories.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: "https://perry-chat.vercel.app/chat" },
    ],
    links: [{ rel: "canonical", href: "https://perry-chat.vercel.app/chat" }],
  }),
});
