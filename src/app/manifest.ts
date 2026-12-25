import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

/** Lets people add Nudges to a phone's home screen or install it as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE.title,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
    display: "standalone",
    background_color: SITE.background,
    theme_color: SITE.ink,
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
