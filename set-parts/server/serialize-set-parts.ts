import type { LegoSetPartsSnapshot } from "./lego-set-parts.js";

export interface LegoSetPartsSnapshotJson {
  setNumber: string;
  rebrickableSetNum: string;
  setName: string | null;
  fetchedAt: string;
  fromCache: boolean;
  summary: {
    lineCount: number;
    requiredLineCount: number;
    requiredPartQuantity: number;
    spareLineCount: number;
  };
  lines: {
    rebrickableInvPartId: number;
    partNum: string;
    colorId: number;
    quantity: number;
    isSpare: boolean;
    partName: string;
    colorName: string;
    colorRgb: string | null;
    imgUrl: string | null;
    elementId: string | null;
  }[];
}

export function legoSetPartsSnapshotToJson(
  snapshot: LegoSetPartsSnapshot
): LegoSetPartsSnapshotJson {
  const required = snapshot.lines.filter((line) => !line.isSpare);
  const spare = snapshot.lines.filter((line) => line.isSpare);

  return {
    setNumber: snapshot.setNumber,
    rebrickableSetNum: snapshot.rebrickableSetNum,
    setName: snapshot.setName,
    fetchedAt: snapshot.fetchedAt.toISOString(),
    fromCache: snapshot.fromCache,
    summary: {
      lineCount: snapshot.lines.length,
      requiredLineCount: required.length,
      requiredPartQuantity: required.reduce((sum, line) => sum + line.quantity, 0),
      spareLineCount: spare.length,
    },
    lines: snapshot.lines,
  };
}