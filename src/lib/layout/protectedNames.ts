/**
 * The protected-names warning (SPEC §3.3): a short, admin-editable list of titles, series and
 * brands that are copyrighted or trademarked. When a customer's text mentions one, the designer
 * shows a friendly note. It's a nudge, not a guarantee: the admin's review of every order is the
 * real check.
 */

export const DEFAULT_PROTECTED_NAMES = [
  "Harry Potter",
  "Hogwarts",
  "Fantastic Beasts",
  "Lord of the Rings",
  "The Hobbit",
  "Middle-earth",
  "Narnia",
  "Game of Thrones",
  "A Song of Ice and Fire",
  "Hunger Games",
  "Twilight",
  "Percy Jackson",
  "Wheel of Time",
  "Discworld",
  "Dune",
  "The Witcher",
  "Throne of Glass",
  "A Court of Thorns and Roses",
  "Fourth Wing",
  "Star Wars",
  "Star Trek",
  "Marvel",
  "Disney",
  "Pixar",
  "DC Comics",
  "Batman",
  "Superman",
  "Spider-Man",
  "Pokémon",
];

export const PROTECTED_NAMES_MAX = 500;
const NAME_MAX = 100;

/** Lower case, accents and punctuation removed, single spaces: "Pokémon!" → "pokemon". */
function simplify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Tidies a stored or typed list: trimmed, no blanks or repeats. */
export function normalizeProtectedNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_PROTECTED_NAMES;
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const name = item.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
    const key = simplify(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length >= PROTECTED_NAMES_MAX) break;
  }
  return names;
}

/** The protected names that appear, as whole words, anywhere in the given texts. */
export function findProtectedNames(texts: string[], names: string[]): string[] {
  const haystack = ` ${texts.map(simplify).join(" ")} `;
  return names.filter((name) => {
    const needle = simplify(name);
    return needle !== "" && haystack.includes(` ${needle} `);
  });
}
