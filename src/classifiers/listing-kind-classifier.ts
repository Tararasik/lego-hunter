import { AdListingKind } from "../generated/prisma/client.js";
import type { OlxAd } from "../olx/types.js";
import {
  classificationText,
  stripHtmlForClassification,
} from "./authenticity-classifier.js";

export type ListingKindInput = Pick<OlxAd, "title" | "description">;

type ListingKindRule = {
  kind: AdListingKind;
  pattern: RegExp;
  /** When set, match title only (not description). */
  titleOnly?: boolean;
};

/**
 * First matching rule wins (ordered: most specific / structural signals first).
 * Default FULL_KIT = no non-kit signal matched (usual OLX full-set listing).
 */
const LISTING_KIND_RULES: ListingKindRule[] = [
  {
    kind: "PARTS_BY_WEIGHT",
    pattern:
      /(?:\d+\s*)?(?:грн|uah)\s*\/\s*кг|(?:за|по)\s+кілограм|(?:за|на)\s+вагу|прода[ються]?\s+на\s+вагу|\d+[\s,.]*\d*\s*кг\s+(?:детал(?:ь|і|ей|я)?|лего|lego)(?![\p{L}\p{N}])/iu,
  },
  {
    kind: "BOX_ONLY",
    titleOnly: true,
    // Require whole word "від" (not prefix of відправка).
    pattern: /коробк[аиі]\s+від(?![\p{L}\p{N}])/iu,
  },
  {
    kind: "INSTRUCTIONS_ONLY",
    titleOnly: true,
    pattern:
      /^інструкці|(?:тільки|лише)\s+інструкці|інструкці[яюї]\s+від(?![\p{L}\p{N}])|інструкці[яюї]\s+до(?![\p{L}\p{N}])/iu,
  },
  {
    kind: "ACCESSORY",
    titleOnly: true,
    pattern: /альтернативн[\p{L}]*\s+інструкці/iu,
  },
  {
    kind: "ACCESSORY",
    pattern:
      /рамк[аиі]\s*\/\s*стенд|рамк[аиі][\p{L}\s]{0,24}стенд|рамк[аиі]\s+для\s+(?:lego|лего|technic|технік|набор|набір)|стенд\s+для\s+(?:lego|лего|набор|набір)/iu,
  },
  {
    kind: "LOT",
    pattern:
      /одним\s+лотом|продаю\s+все\s+разом|все\s+разом|всі\s+разом|(?:за|на)\s+весь\s+лот|лот\s+(?:детал|усіх|lego|лего)|\.{2,}\s*лот\b|(?<![\p{L}\p{N}])лот(?![\p{L}\p{N}])(?!оп)/iu,
  },
  {
    kind: "PART",
    pattern:
      /(?<![\p{L}\p{N}])(?:окрем[аі]|тільки|лише)\s+детал(?:ь|і|ей|я)?(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])одн[ау]\s+детал(?:ь|і)?(?!\s*(?:пожовт|пошкод|відсутн|зламан|втрат|немає|зіпсован|дефект))(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])запчастин(?:и|а|у)?(?![\p{L}\p{N}])|окремі\s+деталі|детал[\p{L}]*\s+поштучно|поштучно[\p{L}\s,|+]{0,48}детал|прода[юм]\s+детал|продам\s+детал|ціна\s+вказана\s+за\s+шт|лот\s+усіх\s+[\p{L}\s]{0,24}детал|детал[\p{L}]*\s+(?:з|із)\s+набору/iu,
  },
];

function textForRule(
  ad: Pick<OlxAd, "title" | "description">,
  titleOnly: boolean | undefined
): string {
  if (titleOnly) {
    return stripHtmlForClassification(ad.title).toLowerCase();
  }
  return classificationText(ad);
}

export function classifyListingKind(ad: ListingKindInput): AdListingKind {
  for (const rule of LISTING_KIND_RULES) {
    const text = textForRule(ad, rule.titleOnly);
    if (rule.pattern.test(text)) {
      return rule.kind;
    }
  }

  return "FULL_KIT";
}