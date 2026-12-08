"use server";

import { updateTag } from "next/cache";
import { normalizeSiteSettings, validateSiteSettings, type SiteSettings } from "@/lib/layout";
import { SETTINGS_KEY, SETTINGS_TAG, getViewer } from "@/lib/settings/server";
import { createClient } from "@/lib/supabase/server";

export type SaveResult = { ok: true } | { ok: false; problems: string[] };

/** Saves the admin settings. The database also refuses anyone who isn't an admin. */
export async function saveSiteSettings(input: SiteSettings): Promise<SaveResult> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return { ok: false, problems: ["Only admins can change these settings."] };

  const settings = normalizeSiteSettings(input);
  const problems = validateSiteSettings(settings);
  if (problems.length > 0) return { ok: false, problems };

  const supabase = await createClient();
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: SETTINGS_KEY, value: settings, updated_at: new Date().toISOString(), updated_by: viewer.userId });
  if (error) {
    return { ok: false, problems: [`The settings couldn't be saved (${error.message}). Has the Milestone 3 database update been run?`] };
  }

  updateTag(SETTINGS_TAG);
  return { ok: true };
}
