import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cloud PerfumeBD",
    short_name: "CloudPerfume",
    description: "Bangladesh's community-powered marketplace for genuine perfumes.",
    start_url: "/",
    display: "standalone",
    background_color: "#14110c",
    theme_color: "#14110c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
