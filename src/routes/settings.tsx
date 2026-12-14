import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/perry/SettingsPage";

export const Route = createFileRoute("/settings")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Settings — Perry Chat" },
      {
        name: "description",
        content:
          "Manage your Perry account, appearance, chat wallpapers, privacy and close friends.",
      },
      { property: "og:title", content: "Settings — Perry Chat" },
      {
        property: "og:description",
        content:
          "Manage your Perry account, appearance, chat wallpapers, privacy and close friends.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});
