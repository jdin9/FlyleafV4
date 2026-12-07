"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { isGoogleSignInEnabled } from "@/lib/supabase/config";

/**
 * Email magic-link and Google sign-in.
 * Clicking the emailed link proves the customer owns the address, so every account is verified.
 */
export function SignInForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const callbackUrl = () => `${window.location.origin}/auth/callback`;

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    setStatus("sending");
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callbackUrl() },
    });
    setStatus(error ? "error" : "sent");
  }

  async function signInWithGoogle() {
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
  }

  if (status === "sent") {
    return (
      <div className="mt-8 border border-fold/30 bg-fold/5 p-5">
        <p className="font-medium">Check your inbox</p>
        <p className="mt-1 text-sm text-ash">
          We sent a sign-in link to <strong>{email}</strong>. Open it on this device to continue.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-6">
      <form onSubmit={sendLink} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="border border-line bg-coal px-4 py-3 text-base font-normal outline-none focus:border-fold"
            placeholder="you@example.com"
          />
        </label>
        <button
          type="submit"
          disabled={status === "sending"}
          className="bg-brass px-6 py-3 text-night hover:bg-brass/85 disabled:opacity-60"
        >
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </button>
        {status === "error" ? (
          <p className="text-sm text-red-400">Something went wrong sending the link. Please try again.</p>
        ) : null}
      </form>

      {isGoogleSignInEnabled ? (
        <>
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-ash">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={signInWithGoogle}
          className="border border-bone/25 bg-coal px-6 py-3 hover:border-bone/60"
        >
          Continue with Google
        </button>
        </>
      ) : null}
    </div>
  );
}
