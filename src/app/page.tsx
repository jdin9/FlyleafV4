import Link from "next/link";

/** Temporary home page. The library and designer arrive in later milestones (see MILESTONES.md). */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-16 px-6 py-20 md:flex-row">
      <section className="flex-1">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-fold">Custom book covers</p>
        <h1 className="mt-5 font-display text-5xl leading-[1.05] tracking-tight md:text-6xl">
          Judge every book by its cover.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
          Design covers for a single favourite or a whole series — measured to your books, printed on quality
          paper and shipped to your door.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/sign-in" className="rounded-full bg-ink px-6 py-3 text-paper hover:bg-ink/85">
            Create an account
          </Link>
          <span className="text-sm text-ink-soft">The designer is coming soon.</span>
        </div>
      </section>

      <BookRow />
    </main>
  );
}

/** Decorative row of spines: one artwork flowing across a set, the idea at the heart of Flyleaf. */
function BookRow() {
  const spines = [
    { width: 46, height: 300 },
    { width: 38, height: 300 },
    { width: 54, height: 300 },
    { width: 30, height: 280 },
    { width: 42, height: 300 },
  ];
  return (
    <div aria-hidden className="flex items-end gap-[3px] rounded-2xl bg-paper-deep p-10 shadow-inner">
      {spines.map((spine, index) => (
        <div
          key={index}
          className="rounded-[3px] shadow-md"
          style={{
            width: spine.width,
            height: spine.height,
            background: "linear-gradient(160deg, #2f5d50 0%, #3f7a68 40%, #a8834f 75%, #1d1b18 100%)",
            backgroundSize: "260px 300px",
            backgroundPosition: `-${spines.slice(0, index).reduce((sum, s) => sum + s.width + 3, 0)}px 0`,
          }}
        />
      ))}
    </div>
  );
}
