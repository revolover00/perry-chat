import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    // The app lives at /chat — send visitors (and the README demo) there.
    throw redirect({ to: "/chat" });
  },
  component: () => null,
});
