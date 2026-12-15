import type { OlxAd } from "./types.js";
import { classifyAuthenticity } from "../classifiers/authenticity-classifier.js";
import { classifyCondition } from "../classifiers/condition-classifier.js";
import { classifyListingKind } from "../classifiers/listing-kind-classifier.js";

export function mapOlxAd(ad: OlxAd) {
  const priceParam = ad.params?.find((param) => param.key === "price");
  const price = priceParam?.value?.value ?? null;

  return {
    externalId: String(ad.id),
    title: ad.title,
    description: ad.description,
    url: ad.url,
    price,
    publishedAt: ad.created_time ? new Date(ad.created_time) : null,
    updatedAt: ad.last_refresh_time ? new Date(ad.last_refresh_time) : null,
    condition: classifyCondition(
      ad.params?.find((param) => param.key === "state")?.value?.key
    ),
    authenticity: classifyAuthenticity(ad),
    listingKind: classifyListingKind(ad),
  };
}
