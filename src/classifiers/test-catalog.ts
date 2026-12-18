import type { MatcherCatalog } from "../services/ad-set-links.js";

/** Minimal Technic catalog for matcher / ingest classification tests. */
export const TEST_MATCHER_CATALOG: MatcherCatalog = {
  setNumbers: new Set(["42096", "42115", "42154", "42158"]),
  sets: [
    {
      setNumber: "42096",
      nameEn: "LEGO Technic Porsche 911 RSR",
    },
    {
      setNumber: "42115",
      nameEn: "LEGO Technic Lamborghini Sián FKP 37",
    },
    {
      setNumber: "42154",
      nameEn: "LEGO Technic Ferrari Daytona SP3",
    },
    {
      setNumber: "42158",
      nameEn: "LEGO Technic NASA Mars Rover Perseverance",
    },
  ],
};