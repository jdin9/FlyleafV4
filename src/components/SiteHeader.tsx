import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";

/** Top bar shown on every page: logo on the left, sign-in or account link on the right. */
export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-line bg-paper/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-2xl tracking-tight">
          Flyleaf
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          {user ? (
            <Link href="/account" className="rounded-full border border-ink/20 px-4 py-2 hover:border-ink/50">
              My account
            </Link>
          ) : (
            <Link href="/sign-in" className="rounded-full bg-ink px-4 py-2 text-paper hover:bg-ink/85">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

/** Shown for a moment while the header checks whether someone is signed in. */
export function SiteHeaderFallback() {
  return (
    <header className="border-b border-line bg-paper/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-2xl tracking-tight">
          Flyleaf
        </Link>
        <span className="h-9 w-24" />
      </div>
    </header>
  );
}
