import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/chat" });
  },
  head: () => ({
    meta: [
      { title: "Perry — Fast, private bilingual chat" },
      {
        name: "description",
        content: "Perry is a private Arabic & English chat app with stories, calls and groups.",
      },
      { property: "og:title", content: "Perry — Fast, private bilingual chat" },
      {
        property: "og:description",
        content: "Perry is a private Arabic & English chat app with stories, calls and groups.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
