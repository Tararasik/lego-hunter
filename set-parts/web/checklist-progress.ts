import type { LegoSetPartsSnapshotJson } from "./api-types.js";
import { collectedForLine, type CollectedCounts } from "./checklist-storage.js";

export interface ChecklistProgress {
  pieces: number;
  totalPieces: number;
  linesDone: number;
  totalLines: number;
}

export function progressFromCounts(
  counts: CollectedCounts,
  lines: LegoSetPartsSnapshotJson["lines"]
): ChecklistProgress {
  const required = lines.filter((line) => !line.isSpare);
  let pieces = 0;
  let linesDone = 0;

  for (const line of required) {
    const n = collectedForLine(counts, line.rebrickableInvPartId);
    pieces += Math.min(n, line.quantity);
    if (n >= line.quantity) {
      linesDone += 1;
    }
  }

  const totalPieces = required.reduce((sum, line) => sum + line.quantity, 0);

  return {
    pieces,
    totalPieces,
    linesDone,
    totalLines: required.length,
  };
}

export function hasAnyCollected(counts: CollectedCounts): boolean {
  return Object.values(counts).some((qty) => qty > 0);
}