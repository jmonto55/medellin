import type { MetadataRoute } from "next";
import { CUTOFF } from "@/modules/delitos/data";
import { allViews, hrefOf } from "@/modules/delitos/routes";
import { SITE } from "@/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return allViews().map((view) => ({ url: SITE.url + hrefOf(view), lastModified: CUTOFF }));
}
