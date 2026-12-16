import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://movifolk.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/movie/", "/person/", "/user/", "/privacy", "/terms", "/contact"],
        disallow: ["/api/", "/admin/", "/profile", "/watchlist", "/auth/", "/*?q="],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
