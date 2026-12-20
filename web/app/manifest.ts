import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ReWaste",
    short_name: "ReWaste",
    description: "Photograph your waste. Sort it, and find someone who can reuse it.",
    start_url: "/",
    display: "standalone",
    background_color: "#eef1ed",
    theme_color: "#eef1ed",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
