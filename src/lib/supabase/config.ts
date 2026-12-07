/**
 * Supabase connection settings, read from environment variables.
 * Set these in Vercel (Project → Settings → Environment Variables) and in a local `.env.local`.
 * They are public by design (the publishable key only allows what row-level security permits).
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** True once both settings exist, so pages can show a friendly notice instead of crashing before setup. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

/** Google sign-in only shows once it's switched on in Supabase and this is set to "on" in Vercel. */
export const isGoogleSignInEnabled = process.env.NEXT_PUBLIC_GOOGLE_SIGNIN === "on";
