import { createFileRoute } from "@tanstack/react-router";
import { SuperAI } from "../components/SuperAI";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Super AI — Chat, kod, rasm va video studiya" },
      { name: "description", content: "O'zbek tilidagi Super AI: chat, kod va bot generatori, rasm va video studiya." },
      { property: "og:title", content: "Super AI" },
      { property: "og:description", content: "Chat, kod, rasm va video studiya — o'zbek tilida." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SuperAI,
});
