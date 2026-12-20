import type { RebrickableSetPartJson } from "./rebrickable-api.js";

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