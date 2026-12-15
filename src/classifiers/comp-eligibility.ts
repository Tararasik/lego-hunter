import type { AdListingKind } from "../generated/prisma/client.js";

/** Kinds that may affect per-set median and best-value picks. */
export const COMP_ELIGIBLE_LISTING_KINDS = [
  "FULL_KIT",
  "UNKNOWN",
] as const satisfies readonly AdListingKind[];

export function isCompEligibleListingKind(kind: AdListingKind): boolean {
  return (COMP_ELIGIBLE_LISTING_KINDS as readonly AdListingKind[]).includes(
    kind
  );
}