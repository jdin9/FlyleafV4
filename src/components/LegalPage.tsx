/** The layout for the Terms and Privacy pages: plain, readable text. */
export const LEGAL_CONTACT_EMAIL = "ffandfproducts@gmail.com";
export const LEGAL_UPDATED = "December 9, 2026";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <p className="text-xs uppercase tracking-[0.25em] text-brass">Flyleaf Frames</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-ash">Last updated {LEGAL_UPDATED}</p>
      <div className="mt-10 flex flex-col gap-4 leading-relaxed text-bone/90 [&_a]:text-brass [&_a]:underline [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-bone [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2">
        {children}
      </div>
    </main>
  );
}
