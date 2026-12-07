import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUser } from "@/lib/supabase/server";
import { SignInForm } from "./SignInForm";

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-20">
      <h1 className="font-display text-4xl tracking-tight">Sign in</h1>
      <p className="mt-3 text-ink-soft">
        We use a verified account for every order so we can keep you updated from proof to delivery.
      </p>
      <Suspense fallback={null}>
        <SignInBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Reads the login cookie and link-error flag, so it renders at request time inside Suspense. */
async function SignInBody({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  if (await getCurrentUser()) redirect("/account");
  const { error } = await searchParams;

  return (
    <>
      {error ? (
        <p className="mt-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          That sign-in link didn&rsquo;t work or has expired. Please request a new one.
        </p>
      ) : null}

      {isSupabaseConfigured ? (
        <SignInForm />
      ) : (
        <p className="mt-8 rounded-lg border border-line bg-paper-deep px-4 py-3 text-sm text-ink-soft">
          Sign-in isn&rsquo;t connected yet. Add the Supabase settings in Vercel to turn it on.
        </p>
      )}
    </>
  );
}
