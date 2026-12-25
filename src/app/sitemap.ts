import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

/** Public pages only: everything else needs an account. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE.url}/signup`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE.url}/login`, changeFrequency: "yearly", priority: 0.4 },
  ];
}
