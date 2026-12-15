import type { AdAuthenticity, AdListingKind } from "../generated/prisma/client.js";
import type { MatcherCatalog } from "../services/ad-set-links.js";
import { matchSetsWithMethods } from "./set-matcher.js";
import { classifyAuthenticity } from "./authenticity-classifier.js";
import { classifyListingKind } from "./listing-kind-classifier.js";

export function matchedSetNumbersFromText(
  title: string,
  description: string,
  catalog: MatcherCatalog
): string[] {
  return matchSetsWithMethods(
    title,
    description,
    catalog.setNumbers,
    catalog.sets
  ).map((match) => match.setNumber);
}

export function classifyAdFields(
  ad: { title: string; description: string },
  catalog: MatcherCatalog
): { authenticity: AdAuthenticity; listingKind: AdListingKind } {
  const matchedSetNumbers = matchedSetNumbersFromText(
    ad.title,
    ad.description,
    catalog
  );
  const listingKind = classifyListingKind(ad);

  return {
    authenticity: classifyAuthenticity(ad, { matchedSetNumbers, listingKind }),
    listingKind,
  };
}