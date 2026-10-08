import { createFileRoute } from "@tanstack/react-router";

// Google Search Console HTML-file verification for perry-chat.vercel.app
export const Route = createFileRoute("/googlee121b36d3a974ce8.html")({
  server: {
    handlers: {
      GET: () =>
        new Response("google-site-verification: googlee121b36d3a974ce8.html", {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    },
  },
});
