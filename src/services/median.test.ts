import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { medianOfSorted, pctBelowMedian } from "./lego-set-median-math.js";

/**
 * LEGO set market + best-value medians use SQL ROUND(PERCENTILE_CONT(0.5)) in lego-set-median-pool.
 * This helper stays for tests and ad-hoc checks on sorted integer prices.
 */
describe("medianOfSorted (integer parity with ROUND(PERCENTILE_CONT(0.5)))", () => {
  const cases: Array<{ prices: number[]; expected: number | null }> = [
    { prices: [], expected: null },
    { prices: [42_000], expected: 42_000 },
    { prices: [10_000, 20_000, 30_000], expected: 20_000 },
    { prices: [10_000, 20_000, 30_000, 40_000], expected: 25_000 },
    { prices: [15_500, 16_200, 16_800], expected: 16_200 },
  ];

  for (const { prices, expected } of cases) {
    it(`${JSON.stringify(prices)} → ${expected}`, () => {
      const sorted = [...prices].sort((a, b) => a - b);
      assert.equal(medianOfSorted(sorted), expected);
    });
  }
});

describe("pctBelowMedian", () => {
  it("rounds percent below median", () => {
    assert.equal(pctBelowMedian(8_000, 10_000), 20);
    assert.equal(pctBelowMedian(11_000, 10_000), -10);
  });
});