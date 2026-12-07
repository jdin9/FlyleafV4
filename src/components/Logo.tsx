import Image from "next/image";
import Link from "next/link";

/** The Flyleaf Frames monogram with the name set beside it, linking home. */
export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3" aria-label="Flyleaf Frames home">
      <Image src="/logo-mark.png" alt="" width={48} height={40} priority className="h-10 w-auto" />
      <span className="font-display text-lg uppercase leading-none tracking-[0.3em]">Flyleaf Frames</span>
    </Link>
  );
}
