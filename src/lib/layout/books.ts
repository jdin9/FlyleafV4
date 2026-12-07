/**
 * Book measurements and their validation (SPEC §5.1).
 * All lengths are millimetres.
 */

export type Book = {
  heightMm: number;
  spineMm: number;
  /** Width of the front cover (the back cover is the same width). */
  coverMm: number;
};

export type BookField = keyof Book;

export type BookIssue = {
  bookIndex: number;
  field: BookField;
  /** Plain-language explanation shown next to the input. */
  message: string;
};

const FIELD_NAMES: Record<BookField, string> = {
  heightMm: "Height",
  spineMm: "Spine width",
  coverMm: "Cover width",
};

/** Sensible physical bounds; anything outside these is almost certainly a typo. */
const LIMITS: Record<BookField, { min: number; max: number }> = {
  heightMm: { min: 50, max: 600 },
  spineMm: { min: 2, max: 150 },
  coverMm: { min: 30, max: 450 },
};

/**
 * Checks every book and returns any problems. An empty list means all measurements are usable.
 * Nothing is changed or blocked silently: the designer shows each message beside its input.
 */
export function validateBooks(books: Book[]): BookIssue[] {
  const issues: BookIssue[] = [];
  books.forEach((book, bookIndex) => {
    (Object.keys(LIMITS) as BookField[]).forEach((field) => {
      const value = book[field];
      const { min, max } = LIMITS[field];
      const name = FIELD_NAMES[field];
      if (!Number.isFinite(value) || value <= 0) {
        issues.push({ bookIndex, field, message: `${name} is needed and must be more than zero.` });
      } else if (value < min) {
        issues.push({ bookIndex, field, message: `${name} looks too small (under ${min} mm). Please check it.` });
      } else if (value > max) {
        issues.push({ bookIndex, field, message: `${name} looks too large (over ${max} mm). Please check it.` });
      }
    });
  });
  return issues;
}

/** Checks a 13-digit ISBN, including its check digit. Spaces and dashes are ignored. */
export function isValidIsbn13(input: string): boolean {
  const digits = input.replace(/[\s-]/g, "");
  if (!/^\d{13}$/.test(digits)) return false;
  const sum = digits
    .slice(0, 12)
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[12]);
}
