import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyAdFields } from "./classify-ad.js";
import { TEST_MATCHER_CATALOG } from "./test-catalog.js";

describe("classifyAdFields", () => {
  it("combines kind, match, and replica-flood authenticity", () => {
    const result = classifyAdFields(
      {
        title: "Lego technic 42154",
        description: "Продаю",
      },
      TEST_MATCHER_CATALOG
    );

    assert.equal(result.listingKind, "FULL_KIT");
    assert.equal(result.authenticity, "REPLICA");
  });

  it("classifies box-only listings without replica-flood default", () => {
    const result = classifyAdFields(
      {
        title: "коробка від 42154",
        description: "",
      },
      TEST_MATCHER_CATALOG
    );

    assert.equal(result.listingKind, "BOX_ONLY");
    assert.equal(result.authenticity, "UNKNOWN");
  });

  it("marks explicit original kits", () => {
    const result = classifyAdFields(
      {
        title: "Оригінальний конструктор LEGO 42096",
        description: "",
      },
      TEST_MATCHER_CATALOG
    );

    assert.equal(result.listingKind, "FULL_KIT");
    assert.equal(result.authenticity, "ORIGINAL");
  });
});