import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña · Planificador familiar" },
      { name: "description", content: "Elige una contraseña nueva para tu cuenta familiar." },
      { property: "og:title", content: "Nueva contraseña · Planificador familiar" },
      { property: "og:description", content: "Elige una contraseña nueva para tu cuenta familiar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => null,
});
