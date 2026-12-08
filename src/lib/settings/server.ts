/**
 * Reading and checking the admin's site settings on the server.
 *
 * Settings are read with a plain (cookie-free) Supabase client inside `"use cache"`, so every page
 * shares one cached copy. Saving in the admin page calls `updateTag(SETTINGS_TAG)`, which makes the
 * next request read the new values straight away.
 */
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_SITE_SETTINGS, normalizeSiteSettings, type SiteSettings } from "@/lib/layout";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "@/lib/supabase/config";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export const SETTINGS_TAG = "site-settings";
/** The row in `site_settings` that holds everything (see supabase/migrations/0002). */
export const SETTINGS_KEY = "main";

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");
  if (!isSupabaseConfigured) return DEFAULT_SITE_SETTINGS;

  const supabase = createPlainClient(supabaseUrl, supabasePublishableKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
  // Before the migration has been run, or if nothing is saved yet, use the defaults.
  if (error || !data) return DEFAULT_SITE_SETTINGS;
  return normalizeSiteSettings(data.value);
}

/** The signed-in user and whether they're an admin. Not cached: it depends on who is asking. */
export async function getViewer(): Promise<{ userId: string; email: string | null; isAdmin: boolean } | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return { userId: user.id, email: user.email ?? null, isAdmin: data?.role === "admin" };
}
