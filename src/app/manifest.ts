import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TraderBook",
    short_name: "TraderBook",
    description: "Talk your sales. Know your profit. Voice bookkeeping for small traders.",
    start_url: "/home",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#0f5132",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
