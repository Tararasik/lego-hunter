/** `GET /api/sets/:setNumber/parts` response shape. */
export type LegoSetPartsSnapshotJson = {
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
  lines: Array<{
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
  }>;
};