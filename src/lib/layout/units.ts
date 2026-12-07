/**
 * Length units. Everything inside Flyleaf is stored in millimetres; other units exist only on screen.
 */

export type Unit = "mm" | "cm" | "in";

export const MM_PER_UNIT: Record<Unit, number> = { mm: 1, cm: 10, in: 25.4 };

/** Units that need the customer to tick the "I understand this is imprecise" box before ordering. */
export const RISKY_UNITS: readonly Unit[] = ["in"];

export function toMm(value: number, unit: Unit): number {
  return value * MM_PER_UNIT[unit];
}

export function fromMm(valueMm: number, unit: Unit): number {
  return valueMm / MM_PER_UNIT[unit];
}

/** Formats a millimetre length in the customer's chosen unit, e.g. "23.5 cm" or "9.25 in". */
export function formatLength(valueMm: number, unit: Unit): string {
  const decimals = unit === "mm" ? 1 : 2;
  const rounded = Number(fromMm(valueMm, unit).toFixed(decimals));
  return `${rounded} ${unit}`;
}
