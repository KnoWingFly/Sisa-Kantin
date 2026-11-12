/**
 * Display-only helpers for canteen text. Stored names are never rewritten: these functions only
 * shape what the list and chips render.
 */

/** Collapses repeated whitespace without touching the stored value. */
function tidy(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * One capitalization rule for every canteen name on Beranda: capitalise the first letter of each
 * word, keep the rest as typed (so "KANTIN A", "McDonald's" and "kantin bu tini" stay stable).
 */
export function displayCanteenName(name: string): string {
  return tidy(name).replace(
    /(^|\s)(\p{L})/gu,
    (_match, space: string, letter: string) => space + letter.toLocaleUpperCase(),
  );
}

/** True when two labels say the same thing, ignoring case and extra spaces. */
export function sameText(a: string, b: string): boolean {
  const left = tidy(a).toLocaleLowerCase();
  const right = tidy(b).toLocaleLowerCase();
  return left.length > 0 && left === right;
}

type CanteenOffer = { name: string; openCount: number };

/** Canteens with offers first, then alphabetical by their displayed name. Never mutates the input. */
export function sortCanteens<T extends CanteenOffer>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    const byOffers = Number(b.openCount > 0) - Number(a.openCount > 0);
    if (byOffers !== 0) return byOffers;
    return displayCanteenName(a.name).localeCompare(displayCanteenName(b.name), undefined, {
      sensitivity: 'base',
    });
  });
}
