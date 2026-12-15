import {
  AdAuthenticity,
  type AdListingKind,
} from "../generated/prisma/client.js";
import type { OlxAd } from "../olx/types.js";
import { isCompEligibleListingKind } from "./comp-eligibility.js";
import { matchesReplicaFloodSet } from "./replica-flood-sets.js";

export type ClassifyAuthenticityOptions = {
  /** Set numbers matched from title/description (ingest or rematch). */
  matchedSetNumbers?: readonly string[];
  /** When set, replica-flood strict rule applies only to comp-eligible kinds. */
  listingKind?: AdListingKind;
};

/** Not preceded/followed by a letter or digit (Unicode). */
function wholeWord(term: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${term}(?![\\p{L}\\p{N}])`, "iu");
}

/** Word starting with stem (e.g. оригінальний, совместимы). */
function wordStem(stem: string): RegExp {
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${stem}[\\p{L}]*(?![\\p{L}\\p{N}])`,
    "iu"
  );
}

const explicitReplicaPatterns: RegExp[] = [
  wordStem("аналог"),
  wholeWord("копія"),
  wholeWord("копия"),
  wholeWord("репліка"),
  wholeWord("реплика"),
  wordStem("совместим"),
  wordStem("сумісн"),
  wordStem("китай"),
  wordStem("ідентичн"),
  /(?<![\p{L}\p{N}])як\s+(?:у|в)\s+ориг(?:інал|инал)[\p{L}]*/iu,
  /рамка\s+на\s+стін[уі]/iu,
  /(?<![\p{L}\p{N}])1\s*в\s*1(?![\p{L}\p{N}])/iu,
  // Compat “1:1 copy” (not Technic 1:8 scale). TODO: narrow to avoid official copy
  // like «масштабі майже 1:1» (e.g. LEGO 43019 football) — e.g. require lego/1:1
  // adjacency or block масштаб…1:1.
  /(?<![\p{L}\p{N}])1\s*:\s*1(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}])не\s+оригінал(?:ом)?(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}])не\s+є\s+оригіналом(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}])не\s+оригинал(?:ом)?(?![\p{L}\p{N}])/iu,
];

const compatWordingPatterns: RegExp[] = [wordStem("сумісн")];

const originalStemPatterns: RegExp[] = [
  wordStem("оригінал"),
  wordStem("оригинал"),
];

/** LEGO product wording — overrides “оригінального дизайну”-only marketing. */
const originalProductPhrase =
  /(?:оригінальн[\p{L}]*\s+(?:конструктор|lego|детал|набор|набір|інструкці)|оригинальн[\p{L}]*\s+(?:конструктор|lego|детал|набор))/iu;

const designMarketingOnly = /(?<![\p{L}\p{N}])оригінальн[\p{L}]*\s+дизайн/iu;

/** Unicode ‼ (U+203C), not ASCII "!". */
const DOUBLE_EXCL = "‼";

/** Title uses ‼ plus compat-shop promo phrases (e.g. ‼️АКЦІЯ‼️, ‼️В НАЯВНОСТІ‼️). */
const compatTitleWithBangPatterns: RegExp[] = [
  /акці[яюі]/iu,
  /у\s+коробц[іи]/iu,
  /в\s+коробц[іи]/iu,
  /в\s+наявност[іи]/iu,
  /кращ[аої]\s+цін[аиії]/iu,
];

function compatShopReplicaSignals(title: string, fullText: string): boolean {
  if (
    title.includes(DOUBLE_EXCL) &&
    compatTitleWithBangPatterns.some((pattern) => pattern.test(title))
  ) {
    return true;
  }

  const scale18 = /(?<![\p{L}\p{N}])1\s*:\s*8(?![\p{L}\p{N}])/iu.test(fullText);
  const hasConstructor = /конструктор/iu.test(fullText);

  if (scale18 && hasConstructor) {
    if (/лего\s+конструктор\s*$/iu.test(title.trim())) {
      return true;
    }
  }

  return false;
}

export function matchesOriginalClaim(text: string): boolean {
  const hasStem = originalStemPatterns.some((pattern) => pattern.test(text));
  if (!hasStem) {
    return false;
  }

  if (designMarketingOnly.test(text) && !originalProductPhrase.test(text)) {
    return false;
  }

  return true;
}

/** @deprecated Use matchesOriginalClaim */
export function hasOriginalProductClaim(text: string): boolean {
  return matchesOriginalClaim(text);
}

export function stripHtmlForClassification(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#?\w+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function classificationText(
  ad: Pick<OlxAd, "title" | "description">
): string {
  const title = stripHtmlForClassification(ad.title);
  const description = stripHtmlForClassification(ad.description ?? "");

  return `${title} ${description}`.toLowerCase();
}

export function classifyAuthenticity(
  ad: Pick<OlxAd, "title" | "description">,
  options: ClassifyAuthenticityOptions = {}
): AdAuthenticity {
  const text = classificationText(ad);
  const titleOnly = classificationText({ title: ad.title, description: "" });

  if (explicitReplicaPatterns.some((pattern) => pattern.test(text))) {
    return "REPLICA";
  }

  if (compatShopReplicaSignals(titleOnly, text)) {
    return "REPLICA";
  }

  if (matchesOriginalClaim(text)) {
    return "ORIGINAL";
  }

  if (compatWordingPatterns.some((pattern) => pattern.test(text))) {
    return "REPLICA";
  }

  const listingKind = options.listingKind ?? "FULL_KIT";
  if (
    matchesReplicaFloodSet(options.matchedSetNumbers) &&
    isCompEligibleListingKind(listingKind)
  ) {
    return "REPLICA";
  }

  return "UNKNOWN";
}
