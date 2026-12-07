/**
 * The curated, print-tested font list shared by all text on a cover (SPEC §5.5).
 * Fonts load only on pages that import this file (the designer), not site-wide.
 */
import {
  Cinzel,
  Cormorant_Garamond,
  Dancing_Script,
  Great_Vibes,
  Josefin_Sans,
  Libre_Baskerville,
  Lora,
  Montserrat,
  Oswald,
  Playfair_Display,
} from "next/font/google";

const playfair = Playfair_Display({ subsets: ["latin"], preload: false });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["600"], preload: false });
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: ["400"], preload: false });
const baskerville = Libre_Baskerville({ subsets: ["latin"], weight: ["400"], preload: false });
const cinzel = Cinzel({ subsets: ["latin"], preload: false });
const lora = Lora({ subsets: ["latin"], preload: false });
const montserrat = Montserrat({ subsets: ["latin"], preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], weight: ["600"], preload: false });
const oswald = Oswald({ subsets: ["latin"], preload: false });
const josefin = Josefin_Sans({ subsets: ["latin"], preload: false });

export type CoverFont = { key: string; label: string; family: string; weight: number };

export const COVER_FONTS: CoverFont[] = [
  { key: "playfair", label: "Playfair Display", family: playfair.style.fontFamily, weight: 400 },
  { key: "cormorant", label: "Cormorant Garamond", family: cormorant.style.fontFamily, weight: 600 },
  { key: "baskerville", label: "Libre Baskerville", family: baskerville.style.fontFamily, weight: 400 },
  { key: "greatvibes", label: "Great Vibes", family: greatVibes.style.fontFamily, weight: 400 },
  { key: "dancing", label: "Dancing Script", family: dancing.style.fontFamily, weight: 600 },
  { key: "cinzel", label: "Cinzel", family: cinzel.style.fontFamily, weight: 400 },
  { key: "lora", label: "Lora", family: lora.style.fontFamily, weight: 400 },
  { key: "montserrat", label: "Montserrat", family: montserrat.style.fontFamily, weight: 400 },
  { key: "oswald", label: "Oswald", family: oswald.style.fontFamily, weight: 400 },
  { key: "josefin", label: "Josefin Sans", family: josefin.style.fontFamily, weight: 400 },
];

export function fontByKey(key: string): CoverFont {
  return COVER_FONTS.find((font) => font.key === key) ?? COVER_FONTS[0];
}
