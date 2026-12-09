import Link from "next/link";
import { LEGAL_CONTACT_EMAIL } from "@/components/LegalPage";
import { ORDERS_OPEN } from "@/lib/launch";

/** Home page. Before launch (ORDERS_OPEN is false) it's a "coming soon" page with no links into the shop. */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-16 px-6 py-20 md:flex-row">
      <section className="flex-1">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-brass">Custom book covers</p>
        <h1 className="mt-5 font-display text-5xl leading-[1.05] tracking-tight md:text-6xl">
          Judge every book by its cover.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ash">
          Design covers for a single favourite or a whole series — measured to your books, printed on quality
          paper and shipped to your door.
        </p>
        {ORDERS_OPEN ? (
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link href="/designer" className="bg-brass px-6 py-3 text-night hover:bg-brass/85">
              Start designing
            </Link>
            <Link href="/sign-in" className="border border-bone/25 px-6 py-3 hover:border-bone/60">
              Create an account
            </Link>
          </div>
        ) : (
          <div className="mt-10">
            <p className="inline-block border border-brass px-5 py-2 text-sm uppercase tracking-[0.25em] text-brass">Coming soon</p>
            <p className="mt-5 text-ash">
              We&rsquo;re putting the finishing touches on the shop. Questions in the meantime?{" "}
              <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-brass underline">
                Email us
              </a>
              .
            </p>
          </div>
        )}
      </section>

      <BookRow />
    </main>
  );
}

/** Decorative row of spines: one artwork flowing across a set, the idea at the heart of Flyleaf Frames. */
function BookRow() {
  const spines = [
    { width: 46, height: 300 },
    { width: 38, height: 300 },
    { width: 54, height: 300 },
    { width: 30, height: 280 },
    { width: 42, height: 300 },
  ];
  return (
    <div aria-hidden className="flex items-end gap-[3px] border border-line bg-coal p-10">
      {spines.map((spine, index) => (
        <div
          key={index}
          className="shadow-lg shadow-black/60"
          style={{
            width: spine.width,
            height: spine.height,
            background: "linear-gradient(165deg, #1a060b 0%, #5c1a28 35%, #8f3a3f 58%, #d6ad6b 80%, #1a060b 100%)",
            backgroundSize: "260px 300px",
            backgroundPosition: `-${spines.slice(0, index).reduce((sum, s) => sum + s.width + 3, 0)}px 0`,
          }}
        />
      ))}
    </div>
  );
}
