/**
 * Listings that may match a set but are not full kits (box-only, etc.).
 * Excluded from hunter medians and best-value picks.
 */

/** Case-insensitive Postgres regex for `title !~* …` filters. */
export const INCOMPLETE_KIT_TITLE_PG_REGEX = "коробк[аиі]\\s+від";

const incompleteKitPatterns: RegExp[] = [
  /коробк[аиі]\s+від/iu,
];

export function isIncompleteKitListing(ad: {
  title: string;
  description?: string | null;
}): boolean {
  const text = `${ad.title} ${ad.description ?? ""}`;
  return incompleteKitPatterns.some((pattern) => pattern.test(text));
}