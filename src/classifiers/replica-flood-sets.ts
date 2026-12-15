/**
 * OLX listings for these set numbers use strict authenticity: ambiguous ads
 * (no original claim) → REPLICA. Independent of `set-aliases.ts` (matching only).
 *
 * Tune after sync: `npm run replica-flood-report` (replica ≥ 5, share ≥ 35%).
 * Add/remove here; do not derive from aliases.
 */
export const REPLICA_FLOOD_SET_NUMBERS_LIST = [
  "42056",
  "42083",
  "42096",
  "42110",
  "42111",
  "42115",
  "42125",
  "42126",
  "42141",
  "42143",
  "42154",
  "42156",
  "42171",
  "42172",
  "42177",
  "42206",
  "42207",
  "42224",
  "42228",
  "42232",
  "42240",
] as const;

export const REPLICA_FLOOD_SET_NUMBERS: ReadonlySet<string> = new Set(
  REPLICA_FLOOD_SET_NUMBERS_LIST
);

export function isReplicaFloodSet(setNumber: string): boolean {
  return REPLICA_FLOOD_SET_NUMBERS.has(setNumber);
}

export function matchesReplicaFloodSet(
  setNumbers: readonly string[] | undefined
): boolean {
  if (setNumbers == null || setNumbers.length === 0) {
    return false;
  }
  return setNumbers.some((setNumber) => isReplicaFloodSet(setNumber));
}