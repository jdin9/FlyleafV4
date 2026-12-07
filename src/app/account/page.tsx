import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-20">
      <h1 className="font-display text-4xl tracking-tight">My account</h1>
      <Suspense fallback={<p className="mt-10 text-ink-soft">Loading…</p>}>
        <AccountDetails />
      </Suspense>
    </main>
  );
}

/** Reads the signed-in user at request time; sends signed-out visitors to the sign-in page. */
async function AccountDetails() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const verified = Boolean(user.email_confirmed_at);

  return (
    <>
      <dl className="mt-10 divide-y divide-line rounded-2xl border border-line bg-white">
        <div className="flex justify-between gap-4 px-6 py-4">
          <dt className="text-ink-soft">Email</dt>
          <dd className="font-medium">{user.email}</dd>
        </div>
        <div className="flex justify-between gap-4 px-6 py-4">
          <dt className="text-ink-soft">Status</dt>
          <dd className={verified ? "font-medium text-fold" : "font-medium text-red-700"}>
            {verified ? "Verified" : "Not verified yet"}
          </dd>
        </div>
      </dl>

      <p className="mt-6 text-sm text-ink-soft">Saved designs and orders will appear here in a later update.</p>

      <form action={signOut} className="mt-10">
        <button type="submit" className="rounded-full border border-ink/20 px-5 py-2 text-sm hover:border-ink/50">
          Sign out
        </button>
      </form>
    </>
  );
}
