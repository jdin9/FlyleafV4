import type { MetadataRoute } from "next";
import { ORDERS_OPEN } from "@/lib/launch";

/** Before launch, search engines only see the coming-soon home page. */
export default function robots(): MetadataRoute.Robots {
  if (ORDERS_OPEN) return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/account", "/orders/"] } };
  return { rules: { userAgent: "*", allow: "/$", disallow: "/" } };
}
