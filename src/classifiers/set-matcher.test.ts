import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractSetNumberCandidates,
  matchSetsWithMethods,
  normalizeSetNumber,
  pickStrongestSetMatches,
  shouldSkipBroadMatching,
} from "./set-matcher.js";
import { TEST_MATCHER_CATALOG } from "./test-catalog.js";

const { setNumbers, sets } = TEST_MATCHER_CATALOG;

describe("normalizeSetNumber", () => {
  it("strips Rebrickable -1 suffix", () => {
    assert.equal(normalizeSetNumber("42154-1"), "42154");
  });
});

describe("extractSetNumberCandidates", () => {
  it("finds 4–5 digit set ids", () => {
    assert.deepEqual(extractSetNumberCandidates("LEGO Technic 42154 new"), [
      "42154",
    ]);
  });
});

describe("shouldSkipBroadMatching", () => {
  it("skips lot listings", () => {
    assert.equal(
      shouldSkipBroadMatching("Продаю одним лотом", "technic"),
      true
    );
  });
});

describe("matchSetsWithMethods", () => {
  it("matches by set number in catalog", () => {
    const matches = matchSetsWithMethods(
      "LEGO Technic 42154",
      "",
      setNumbers,
      sets
    );
    assert.deepEqual(matches, [{ setNumber: "42154", method: "SET_NUMBER" }]);
  });

  it("matches by alias when number omitted", () => {
    const matches = matchSetsWithMethods(
      "LEGO Technic Porsche 911 RSR",
      "б/у",
      setNumbers,
      sets
    );
    assert.deepEqual(matches, [{ setNumber: "42096", method: "ALIAS" }]);
  });

  it("does not alias-match multi-set lots", () => {
    const matches = matchSetsWithMethods(
      "одним лотом Porsche 911 RSR та lamborghini",
      "",
      setNumbers,
      sets
    );
    assert.equal(matches.length, 0);
  });

  it("prefers set number over alias when both present", () => {
    const matches = matchSetsWithMethods(
      "42154 Porsche 911 RSR",
      "",
      setNumbers,
      sets
    );
    assert.deepEqual(matches, [{ setNumber: "42154", method: "SET_NUMBER" }]);
  });

  it("ignores unknown set numbers", () => {
    const matches = matchSetsWithMethods(
      "LEGO 99999",
      "",
      setNumbers,
      sets
    );
    assert.equal(matches.length, 0);
  });
});

describe("pickStrongestSetMatches", () => {
  it("keeps one match, preferring set number and text order", () => {
    const matches = matchSetsWithMethods(
      "репліка 42096 та 42154",
      "",
      setNumbers,
      sets
    );
    assert.equal(matches.length, 2);

    const capped = pickStrongestSetMatches(matches, "репліка 42096 та 42154", "", 1);
    assert.deepEqual(capped, [{ setNumber: "42096", method: "SET_NUMBER" }]);
  });

  it("prefers set number over alias when capping", () => {
    const capped = pickStrongestSetMatches(
      [
        { setNumber: "42096", method: "ALIAS" },
        { setNumber: "42154", method: "SET_NUMBER" },
      ],
      "42154 Porsche",
      "",
      1
    );
    assert.deepEqual(capped, [{ setNumber: "42154", method: "SET_NUMBER" }]);
  });
});