import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/components/perry/ProfilePage";

export const Route = createFileRoute("/profile/$userId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Profile — Perry" },
      {
        name: "description",
        content: "View a Perry profile, add them as a friend, or start a chat.",
      },
      { property: "og:title", content: "Profile — Perry" },
      {
        property: "og:description",
        content: "View a Perry profile, add them as a friend, or start a chat.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: function ProfileRoute() {
    const { userId } = Route.useParams();
    return <ProfilePage userId={userId} />;
  },
});
