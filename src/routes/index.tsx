import { createFileRoute } from "@tanstack/react-router";
import { ChatApp } from "@/components/perry/ChatApp";

export const Route = createFileRoute("/")({
  component: ChatApp,
});
