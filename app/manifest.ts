import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Painel | Chalé 4 Elementos",
    short_name: "Chalé 4E",
    description: "Painel de estatísticas do Chalé 4 Elementos",
    start_url: "/painel",
    display: "standalone",
    background_color: "#111311",
    theme_color: "#c5a880",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
