/**
 * Supabase with the secret key, for server code only. It bypasses row-level security, so it's used
 * only where the server itself must act: creating orders and recording payments from Stripe.
 * The key lives in Vercel as SUPABASE_SECRET_KEY (Supabase → Project Settings → API Keys → Secret keys).
 */
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

export const isSupabaseAdminConfigured = Boolean(supabaseUrl && process.env.SUPABASE_SECRET_KEY);

export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
