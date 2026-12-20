import type { AdListingKind } from "../generated/prisma/client.js";
import { COMP_ELIGIBLE_LISTING_KIND_VALUES } from "../filters/listing-filter-values.js";

/** Kinds that may affect per-set median and best-value picks. */
export const COMP_ELIGIBLE_LISTING_KINDS =
  COMP_ELIGIBLE_LISTING_KIND_VALUES as readonly AdListingKind[];

export function isCompEligibleListingKind(kind: AdListingKind): boolean {
  return (COMP_ELIGIBLE_LISTING_KINDS as readonly AdListingKind[]).includes(
    kind
  );
}