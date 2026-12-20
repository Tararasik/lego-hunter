import type { LegoSetPartsSnapshotJson } from "./api-types.js";

const STORAGE_PREFIX = "lego-hunter-parts-check:";

export type CollectedCounts = Record<number, number>;

interface StoredV2 {
  v: 2;
  counts: Record<string, number>;
}

export function checklistStorageKey(setNumber: string): string {
  return `${STORAGE_PREFIX}${setNumber}`;
}

function storageKey(setNumber: string): string {
  return checklistStorageKey(setNumber);
}

export function collectedCountsToStorageJson(counts: CollectedCounts): string {
  const countsJson: Record<string, number> = {};
  for (const [id, qty] of Object.entries(counts)) {
    if (qty > 0) countsJson[String(id)] = qty;
  }
  const payload: StoredV2 = { v: 2, counts: countsJson };
  return JSON.stringify(payload);
}

function parseCountsRecord(raw: Record<string, number>): CollectedCounts {
  const out: CollectedCounts = {};
  for (const [key, value] of Object.entries(raw)) {
    const id = Number(key);
    if (!Number.isFinite(id) || value <= 0) continue;
    out[id] = Math.floor(value);
  }
  return out;
}

/** Load counts; migrates legacy checkbox list (id → full line qty) when lines are known. */
export function loadCollectedCounts(
  setNumber: string,
  lines?: LegoSetPartsSnapshotJson["lines"]
): CollectedCounts {
  try {
    const raw = localStorage.getItem(storageKey(setNumber));
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      const legacyIds = parsed.filter((id): id is number => typeof id === "number");
      const counts: CollectedCounts = {};
      for (const id of legacyIds) {
        const line = lines?.find((row) => row.rebrickableInvPartId === id);
        counts[id] = line?.quantity ?? 1;
      }
      if (lines && legacyIds.length > 0) {
        saveCollectedCounts(setNumber, counts);
      }
      return counts;
    }

    if (
      parsed &&
      typeof parsed === "object" &&
      "v" in parsed &&
      (parsed as StoredV2).v === 2 &&
      "counts" in parsed
    ) {
      return parseCountsRecord((parsed as StoredV2).counts);
    }

    return {};
  } catch {
    return {};
  }
}

export function saveCollectedCounts(
  setNumber: string,
  counts: CollectedCounts
): void {
  const countsJson: Record<string, number> = {};
  for (const [id, qty] of Object.entries(counts)) {
    if (qty > 0) countsJson[String(id)] = qty;
  }

  localStorage.setItem(
    storageKey(setNumber),
    collectedCountsToStorageJson(counts)
  );
}

export function collectedForLine(
  counts: CollectedCounts,
  invPartId: number
): number {
  return counts[invPartId] ?? 0;
}

export function clampCollected(value: number, lineQty: number): number {
  return Math.min(lineQty, Math.max(0, value));
}

/** Set numbers that have a checklist entry in this browser (`localStorage`). */
export function listChecklistSetNumbers(): string[] {
  if (typeof localStorage === "undefined") {
    return [];
  }

  const setNumbers: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) {
      setNumbers.push(key.slice(STORAGE_PREFIX.length));
    }
  }

  return setNumbers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}