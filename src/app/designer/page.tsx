import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Designer } from "@/components/designer/Designer";
import { ORDERS_OPEN } from "@/lib/launch";
import { getSiteSettings, getViewer } from "@/lib/settings/server";

export const metadata: Metadata = {
  title: "Designer — Flyleaf Frames",
  description: "Design custom covers for your books.",
};

export default function DesignerPage() {
  return (
    <Suspense fallback={<p className="px-6 py-20 text-center text-ash">Opening the designer…</p>}>
      <DesignerGate />
    </Suspense>
  );
}

/** Before launch, only admins can open the designer; everyone else goes back to the home page. */
async function DesignerGate() {
  if (!ORDERS_OPEN && !(await getViewer())?.isAdmin) redirect("/");
  const siteSettings = await getSiteSettings();
  return <Designer siteSettings={siteSettings} />;
}
