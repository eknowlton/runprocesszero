import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const toolKeys = [
    "domain",
    "email",
    "web",
    "marketing",
    "phishing",
    "passphrase",
    "office",
  ];

  return [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/tools`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/checkup`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...toolKeys.map((tool) => ({
      url: `${SITE_URL}/tools?tool=${tool}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
