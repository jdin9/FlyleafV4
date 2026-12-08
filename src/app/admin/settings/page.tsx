import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSiteSettings, getViewer } from "@/lib/settings/server";
import { AdminNav } from "../AdminNav";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Admin settings — Flyleaf Frames" };

export default function AdminSettingsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
      <p className="text-xs uppercase tracking-[0.25em] text-brass">Admin</p>
      <h1 className="mt-2 font-display text-3xl tracking-tight">Settings</h1>
      <AdminNav current="settings" />
      <p className="mt-2 text-sm text-ash">
        Paper sizes, prices and layout rules. Changes apply to the designer and print files as soon as you save.
      </p>
      <Suspense fallback={<p className="mt-10 text-ash">Loading…</p>}>
        <AdminGate />
      </Suspense>
    </main>
  );
}

/** Only admins get past this point; everyone else sees a short note. */
async function AdminGate() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (!viewer.isAdmin) {
    return (
      <div className="mt-10 border border-line bg-coal p-6 text-sm text-ash">
        This page is for Flyleaf Frames admins only. <Link href="/designer" className="text-brass underline">Go to the designer</Link>.
      </div>
    );
  }
  const settings = await getSiteSettings();
  return <SettingsForm initial={settings} />;
}
