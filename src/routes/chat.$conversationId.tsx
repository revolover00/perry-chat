import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/chat/$conversationId")({
  component: () => null,
  head: () => ({
    meta: [
      { title: "Conversation — Perry" },
      {
        name: "description",
        content: "Your private Perry conversation, messages and shared media.",
      },
      { property: "og:title", content: "Conversation — Perry" },
      {
        property: "og:description",
        content: "Your private Perry conversation, messages and shared media.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
