import { AdListingKind } from "../generated/prisma/client.js";
import type { OlxAd } from "../olx/types.js";
import { classificationText } from "./authenticity-classifier.js";

type ListingKindRule = {
  kind: AdListingKind;
  pattern: RegExp;
};

/**
 * First matching rule wins (ordered: most specific / structural signals first).
 * Default FULL_KIT = no non-kit signal matched (usual OLX full-set listing).
 */
const LISTING_KIND_RULES: ListingKindRule[] = [
  {
    kind: "PARTS_BY_WEIGHT",
    pattern:
      /(?:\d+\s*)?(?:грн|uah)\s*\/\s*кг|(?:за|по)\s+кілограм|(?:за|на)\s+вагу|прода[ються]?\s+на\s+вагу/iu,
  },
  {
    kind: "BOX_ONLY",
    // Require whole word "від" (not prefix of відправка).
    pattern: /коробк[аиі]\s+від(?![\p{L}\p{N}])/iu,
  },
  {
    kind: "INSTRUCTIONS_ONLY",
    pattern:
      /(?:тільки|лише)\s+інструкці|інструкці[яюї]\s+(?:від|до)|одн[аи]\s+інструкці/iu,
  },
  {
    kind: "ACCESSORY",
    pattern:
      /альтернативн[\p{L}]*\s+інструкці|рамк[аиі]\s*\/\s*стенд|рамк[аиі][\p{L}\s]{0,24}стенд|стенд\s+для\s+(?:lego|лего|набор|набір)/iu,
  },
  {
    kind: "LOT",
    pattern:
      /одним\s+лотом|продаю\s+все\s+разом|все\s+разом|всі\s+разом|багато\s+наборів|велика\s+колекці/iu,
  },
  {
    kind: "PART",
    pattern:
      /(?<![\p{L}\p{N}])(?:окрем[аі]|тільки|лише)\s+детал(?:ь|і|ей|я)?(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])одн[ау]\s+детал(?:ь|і)?(?!\s*(?:пожовт|пошкод|відсутн|зламан|втрат|немає|зіпсован|дефект))(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])запчастин(?:и|а|у)?(?![\p{L}\p{N}])|окремі\s+деталі/iu,
  },
];

export function classifyListingKind(
  ad: Pick<OlxAd, "title" | "description">
): AdListingKind {
  const text = classificationText(ad);

  for (const rule of LISTING_KIND_RULES) {
    if (rule.pattern.test(text)) {
      return rule.kind;
    }
  }

  return "FULL_KIT";
}