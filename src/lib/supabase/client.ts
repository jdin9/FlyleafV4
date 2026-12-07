import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "./config";

/** Supabase client for use in client components (runs in the browser). */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
