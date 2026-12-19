import { prisma } from "../../src/db/prisma.js";
import {
  fetchAllSetParts,
  type RebrickableSetPartJson,
  resolveRebrickableSetNum,
  RebrickableApiError,
} from "./rebrickable-api.js";

export class LegoSetPartsError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "LegoSetPartsError";
    this.status = status;
  }
}

export interface LegoSetPartsLine {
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
}

export interface LegoSetPartsSnapshot {
  setNumber: string;
  rebrickableSetNum: string;
  setName: string | null;
  fetchedAt: Date;
  fromCache: boolean;
  lines: LegoSetPartsLine[];
}

export function mapRebrickablePartRow(
  row: RebrickableSetPartJson
): LegoSetPartsLine {
  return {
    rebrickableInvPartId: row.inv_part_id,
    partNum: row.part.part_num,
    colorId: row.color.id,
    quantity: row.quantity,
    isSpare: row.is_spare,
    partName: row.part.name,
    colorName: row.color.name,
    colorRgb: row.color.rgb,
    imgUrl: row.part.part_img_url,
    elementId: row.element_id,
  };
}

function normalizeSetNumberFromApi(setNum: string): string {
  return setNum.replace(/-1$/, "");
}

export interface GetLegoSetPartsOptions {
  forceRefresh?: boolean;
}

async function readCachedSnapshot(
  legoSetId: string
): Promise<LegoSetPartsSnapshot | null> {
  const cache = await prisma.legoSetPartsCache.findUnique({
    where: { legoSetId },
    include: {
      legoSet: true,
      lines: { orderBy: [{ isSpare: "asc" }, { partName: "asc" }] },
    },
  });

  if (!cache) {
    return null;
  }

  return {
    setNumber: cache.legoSet.setNumber,
    rebrickableSetNum: cache.rebrickableSetNum,
    setName: cache.legoSet.nameEn,
    fetchedAt: cache.fetchedAt,
    fromCache: true,
    lines: cache.lines.map((line) => ({
      rebrickableInvPartId: line.rebrickableInvPartId,
      partNum: line.partNum,
      colorId: line.colorId,
      quantity: line.quantity,
      isSpare: line.isSpare,
      partName: line.partName,
      colorName: line.colorName,
      colorRgb: line.colorRgb,
      imgUrl: line.imgUrl,
      elementId: line.elementId,
    })),
  };
}

async function persistSnapshot(
  legoSetId: string,
  rebrickableSetNum: string,
  lines: LegoSetPartsLine[]
): Promise<LegoSetPartsSnapshot> {
  const fetchedAt = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.legoSetPartsCacheLine.deleteMany({ where: { legoSetId } });
    await tx.legoSetPartsCache.upsert({
      where: { legoSetId },
      create: { legoSetId, rebrickableSetNum, fetchedAt },
      update: { rebrickableSetNum, fetchedAt },
    });
    if (lines.length > 0) {
      await tx.legoSetPartsCacheLine.createMany({
        data: lines.map((line) => ({
          legoSetId,
          rebrickableInvPartId: line.rebrickableInvPartId,
          partNum: line.partNum,
          colorId: line.colorId,
          quantity: line.quantity,
          isSpare: line.isSpare,
          partName: line.partName,
          colorName: line.colorName,
          colorRgb: line.colorRgb,
          imgUrl: line.imgUrl,
          elementId: line.elementId,
        })),
      });
    }
  });

  const fresh = await readCachedSnapshot(legoSetId);
  if (!fresh) {
    throw new LegoSetPartsError(500, "Failed to read parts cache after save");
  }
  return { ...fresh, fromCache: false };
}

export async function getLegoSetPartsSnapshot(
  setNumber: string,
  options: GetLegoSetPartsOptions = {}
): Promise<LegoSetPartsSnapshot> {
  const existing = await prisma.legoSet.findUnique({ where: { setNumber } });

  if (existing && !options.forceRefresh) {
    const cached = await readCachedSnapshot(existing.id);
    if (cached) {
      return cached;
    }
  }

  try {
    const { rebrickableSetNum, set } = await resolveRebrickableSetNum(setNumber);
    const normalized = normalizeSetNumberFromApi(set.set_num);

    const legoSet = await prisma.legoSet.upsert({
      where: { setNumber: normalized },
      create: {
        setNumber: normalized,
        nameEn: set.name || null,
        year: set.year || null,
        pieces: set.num_parts || null,
        imageUrl: set.set_img_url,
      },
      update: {
        nameEn: set.name || null,
        year: set.year || null,
        pieces: set.num_parts || null,
        imageUrl: set.set_img_url,
      },
    });

    if (!options.forceRefresh) {
      const cached = await readCachedSnapshot(legoSet.id);
      if (cached) {
        return cached;
      }
    }

    const apiRows = await fetchAllSetParts(rebrickableSetNum);
    const lines = apiRows.map(mapRebrickablePartRow);
    return persistSnapshot(legoSet.id, rebrickableSetNum, lines);
  } catch (error) {
    if (error instanceof RebrickableApiError) {
      throw new LegoSetPartsError(error.status, error.message);
    }
    throw error;
  }
}