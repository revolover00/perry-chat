import { createFileRoute } from "@tanstack/react-router";
import { SearchPage } from "@/components/perry/SearchPage";

export const Route = createFileRoute("/search")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Find people — Perry" },
      {
        name: "description",
        content: "Search Perry users by name or username and send friend requests.",
      },
      { property: "og:title", content: "Find people — Perry" },
      {
        property: "og:description",
        content: "Search Perry users by name or username and send friend requests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});
