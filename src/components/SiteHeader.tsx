import Link from "next/link";
import { Logo } from "./Logo";
import { ORDERS_OPEN } from "@/lib/launch";
import { getViewer } from "@/lib/settings/server";

/** Top bar shown on every page: logo on the left, sign-in or account link on the right. */
export async function SiteHeader() {
  const user = await getViewer();
  // Before launch, visitors see only the logo; admins still get the full menu.
  if (!ORDERS_OPEN && !user?.isAdmin) {
    return (
      <header className="border-b border-line bg-night/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
        </div>
      </header>
    );
  }

  return (
    <header className="border-b border-line bg-night/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Logo />
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/designer" className="text-ash hover:text-bone">
            Designer
          </Link>
          {user?.isAdmin ? (
            <Link href="/admin/orders" className="text-ash hover:text-bone">
              Admin
            </Link>
          ) : null}
          {user ? (
            <Link href="/account" className="whitespace-nowrap border border-bone/25 px-4 py-2 hover:border-bone/60">
              My account
            </Link>
          ) : (
            <Link href="/sign-in" className="whitespace-nowrap bg-brass px-4 py-2 text-night hover:bg-brass/85">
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
    <header className="border-b border-line bg-night/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Logo />
        <span className="h-9 w-24" />
      </div>
    </header>
  );
}
