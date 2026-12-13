import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChatApp } from "@/components/perry/ChatApp";

export const Route = createFileRoute("/chat")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Chats — Perry" },
      {
        name: "description",
        content: "Your Perry conversations, groups and stories in one place.",
      },
      { property: "og:title", content: "Chats — Perry" },
      {
        property: "og:description",
        content: "Your Perry conversations, groups and stories in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <>
      <ChatApp />
      <Outlet />
    </>
  ),
});
