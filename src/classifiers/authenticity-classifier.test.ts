import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyAuthenticity,
  matchesOriginalClaim,
} from "./authenticity-classifier.js";

describe("matchesOriginalClaim", () => {
  it("accepts original product wording", () => {
    assert.equal(
      matchesOriginalClaim("оригінальний конструктор lego technic"),
      true
    );
  });

  it("rejects design-only marketing", () => {
    assert.equal(matchesOriginalClaim("оригінальний дизайн суперкара"), false);
  });
});

describe("classifyAuthenticity", () => {
  it("flags explicit replica wording", () => {
    assert.equal(
      classifyAuthenticity({
        title: "LEGO 42154 репліка",
        description: "",
      }),
      "REPLICA"
    );
  });

  it("flags compat / analog terms", () => {
    assert.equal(
      classifyAuthenticity({
        title: "аналог technic 42115",
        description: "",
      }),
      "REPLICA"
    );
  });

  it("marks original when seller claims original product", () => {
    assert.equal(
      classifyAuthenticity({
        title: "Оригінальний LEGO Technic 42154",
        description: "Повний набір",
      }),
      "ORIGINAL"
    );
  });

  it("stays unknown without replica or original signals", () => {
    assert.equal(
      classifyAuthenticity({
        title: "Lego technic 42154",
        description: "Продаю набір",
      }),
      "UNKNOWN"
    );
  });

  it("applies replica-flood strict rule for flood sets", () => {
    assert.equal(
      classifyAuthenticity(
        {
          title: "Lego technic 42154",
          description: "",
        },
        { matchedSetNumbers: ["42154"], listingKind: "FULL_KIT" }
      ),
      "REPLICA"
    );
  });

  it("skips replica-flood for non-comp listing kinds", () => {
    assert.equal(
      classifyAuthenticity(
        {
          title: "коробка від 42154",
          description: "",
        },
        { matchedSetNumbers: ["42154"], listingKind: "BOX_ONLY" }
      ),
      "UNKNOWN"
    );
  });
});