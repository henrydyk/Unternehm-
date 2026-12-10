import type { MetadataRoute } from "next";
import { config } from "@/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: config.produktName,
    short_name: config.produktName,
    description: "Anfragen von Kunden strukturiert empfangen und bearbeiten.",
    lang: "de",
    start_url: "/posteingang",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#1d4ed8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
