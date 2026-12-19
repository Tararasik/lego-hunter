import type { LegoSetPartsSnapshotJson } from "./api-types.js";
import {
  clampCollected,
  type CollectedCounts,
} from "./checklist-storage.js";

export interface ExternalBrickPart {
  elementId?: string;
  partNumber: string;
  name?: string;
  colorName: string;
  quantity: number;
  found: number;
  hideFlag?: boolean;
}

export interface ExternalChecklistEntry {
  checklistId?: string;
  brickset: {
    setNumber: string;
    name?: string;
  };
  brickParts: ExternalBrickPart[];
}

export interface ImportChecklistResult {
  counts: CollectedCounts;
  matchedLines: number;
  unmatched: Array<{
    partNumber: string;
    colorName: string;
    elementId?: string;
    found: number;
  }>;
  externalSetNumber: string;
  setNumberMismatch: boolean;
}

type InventoryLine = LegoSetPartsSnapshotJson["lines"][number];

export function normalizeExternalSetNumber(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.replace(/-1$/, "");
}

function isBrickPartArray(value: unknown): value is ExternalBrickPart[] {
  return Array.isArray(value);
}

/** Supports `brickParts` on the entry or nested under `brickset` (Brickset Checklist export). */
export function normalizeChecklistEntryFromRaw(
  value: unknown
): ExternalChecklistEntry | null {
  if (value === null || typeof value !== "object") {
    return null;
  }

  const obj = value as Record<string, unknown>;
  const bricksetRaw = obj.brickset;
  if (bricksetRaw === null || typeof bricksetRaw !== "object") {
    return null;
  }

  const brickset = bricksetRaw as Record<string, unknown>;
  const setNumber = brickset.setNumber;
  if (typeof setNumber !== "string" || setNumber.trim() === "") {
    return null;
  }

  let brickParts: ExternalBrickPart[] | undefined;
  if (isBrickPartArray(obj.brickParts)) {
    brickParts = obj.brickParts;
  } else if (isBrickPartArray(brickset.brickParts)) {
    brickParts = brickset.brickParts;
  }

  if (!brickParts) {
    return null;
  }

  return {
    checklistId:
      typeof obj.checklistId === "string" ? obj.checklistId : undefined,
    brickset: {
      setNumber,
      name: typeof brickset.name === "string" ? brickset.name : undefined,
    },
    brickParts,
  };
}

function brickMergeKey(brick: ExternalBrickPart): string {
  const elementId = brick.elementId?.trim();
  if (elementId) {
    return `e:${elementId}`;
  }
  return `p:${brick.partNumber}:${normColor(brick.colorName)}`;
}

/** Same set exported twice (e.g. one empty copy) → one merged parts list, max `found` per part. */
export function mergeChecklistEntries(
  entries: ExternalChecklistEntry[]
): ExternalChecklistEntry[] {
  const metaBySet = new Map<string, ExternalChecklistEntry["brickset"]>();
  const partsBySet = new Map<string, Map<string, ExternalBrickPart>>();

  for (const entry of entries) {
    const setNum = normalizeExternalSetNumber(entry.brickset.setNumber);
    if (!metaBySet.has(setNum)) {
      metaBySet.set(setNum, entry.brickset);
    }

    let partMap = partsBySet.get(setNum);
    if (!partMap) {
      partMap = new Map();
      partsBySet.set(setNum, partMap);
    }

    for (const brick of entry.brickParts) {
      const key = brickMergeKey(brick);
      const found = Number(brick.found);
      const prev = partMap.get(key);
      const prevFound = prev ? Number(prev.found) || 0 : 0;
      const nextFound = Number.isFinite(found) ? found : 0;
      if (!prev || nextFound > prevFound) {
        partMap.set(key, { ...brick, found: nextFound });
      }
    }
  }

  return [...partsBySet.entries()].map(([setNum, partMap]) => ({
    brickset: metaBySet.get(setNum)!,
    brickParts: [...partMap.values()],
  }));
}

export function parseExternalChecklistEntries(raw: unknown): ExternalChecklistEntry[] {
  if (Array.isArray(raw)) {
    const entries = raw
      .map(normalizeChecklistEntryFromRaw)
      .filter((entry): entry is ExternalChecklistEntry => entry !== null);
    return mergeChecklistEntries(entries);
  }
  const one = normalizeChecklistEntryFromRaw(raw);
  return one ? mergeChecklistEntries([one]) : [];
}

/** @deprecated Use parseExternalChecklistEntries */
export function parseExternalChecklistPayload(
  raw: unknown
): ExternalChecklistEntry | null {
  const entries = parseExternalChecklistEntries(raw);
  return entries[0] ?? null;
}

function normColor(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchInventoryLine(
  brick: ExternalBrickPart,
  lines: InventoryLine[]
): InventoryLine | null {
  const elementId = brick.elementId?.trim();
  if (elementId) {
    const byElement = lines.filter(
      (line) => line.elementId != null && line.elementId === elementId
    );
    if (byElement.length === 1) {
      return byElement[0]!;
    }
    if (byElement.length > 1) {
      const byQty = byElement.filter((line) => line.quantity === brick.quantity);
      if (byQty.length === 1) {
        return byQty[0]!;
      }
      return byElement[0]!;
    }
  }

  const color = normColor(brick.colorName);
  const byPartColor = lines.filter(
    (line) =>
      line.partNum === brick.partNumber &&
      normColor(line.colorName) === color
  );
  if (byPartColor.length === 1) {
    return byPartColor[0]!;
  }
  if (byPartColor.length > 1) {
    const byQty = byPartColor.filter((line) => line.quantity === brick.quantity);
    if (byQty.length === 1) {
      return byQty[0]!;
    }
  }

  const byPart = lines.filter((line) => line.partNum === brick.partNumber);
  if (byPart.length === 1) {
    return byPart[0]!;
  }

  return null;
}

/** Map external `found` counts onto Rebrickable inventory line ids. */
export function importExternalChecklist(
  payload: unknown,
  lines: InventoryLine[],
  expectedSetNumber: string,
  existing: CollectedCounts = {}
): ImportChecklistResult {
  const entries = parseExternalChecklistEntries(payload);
  if (entries.length === 0) {
    throw new Error("Unrecognized checklist JSON (expected brickset + brickParts)");
  }

  const pageSetNumber = normalizeExternalSetNumber(expectedSetNumber);
  const entry =
    entries.find(
      (item) =>
        normalizeExternalSetNumber(item.brickset.setNumber) === pageSetNumber
    ) ?? entries[0]!;

  const externalSetNumber = normalizeExternalSetNumber(entry.brickset.setNumber);
  const setNumberMismatch = externalSetNumber !== pageSetNumber;

  const counts: CollectedCounts = { ...existing };
  const unmatched: ImportChecklistResult["unmatched"] = [];
  let matchedLines = 0;

  const matchedIds = new Set<number>();

  for (const brick of entry.brickParts) {
    const found = Number(brick.found);
    if (!Number.isFinite(found) || found <= 0) {
      continue;
    }

    const line = matchInventoryLine(brick, lines);
    if (!line) {
      unmatched.push({
        partNumber: brick.partNumber,
        colorName: brick.colorName,
        elementId: brick.elementId,
        found,
      });
      continue;
    }

    const qty = clampCollected(Math.floor(found), line.quantity);
    if (qty > 0) {
      const prev = counts[line.rebrickableInvPartId] ?? 0;
      counts[line.rebrickableInvPartId] = Math.max(prev, qty);
      if (!matchedIds.has(line.rebrickableInvPartId)) {
        matchedIds.add(line.rebrickableInvPartId);
        matchedLines += 1;
      }
    }
  }

  return {
    counts,
    matchedLines,
    unmatched,
    externalSetNumber,
    setNumberMismatch,
  };
}