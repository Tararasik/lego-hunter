import { AdAuthenticity } from "../generated/prisma/client.js";
import type { OlxAd } from "../olx/types.js";

const replicaPatterns = [
  /аналог/i,
  /копія/i,
  /копия/i,
  /репліка/i,
  /реплика/i,
  /сумісний/i,
  /сумісні/i,
  /сумісного/i,
  /совместимый/i,
  /совместим/i,
  /не\s+оригінал/,
  /не\s+є\s+оригіналом/,
  /не\s+оригинал/,
  /китай/,
];

const originalPatterns = [/оригінал/i, /оригинал/i];

export function classifyAuthenticity(
  ad: Pick<OlxAd, "title" | "description">
): AdAuthenticity {
  const text = `${ad.title} ${ad.description}`.toLowerCase();

  if (replicaPatterns.some((pattern) => pattern.test(text))) {
    return "REPLICA";
  }

  if (originalPatterns.some((pattern) => pattern.test(text))) {
    return "ORIGINAL";
  }

  return "UNKNOWN";
}
