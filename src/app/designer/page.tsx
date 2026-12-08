import type { Metadata } from "next";
import { Designer } from "@/components/designer/Designer";
import { getSiteSettings } from "@/lib/settings/server";

export const metadata: Metadata = {
  title: "Designer — Flyleaf Frames",
  description: "Design custom covers for your books.",
};

export default async function DesignerPage() {
  const siteSettings = await getSiteSettings();
  return <Designer siteSettings={siteSettings} />;
}
