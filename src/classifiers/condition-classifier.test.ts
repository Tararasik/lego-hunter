import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyCondition } from "./condition-classifier.js";

describe("classifyCondition", () => {
  it("maps OLX state keys", () => {
    assert.equal(classifyCondition("new"), "NEW");
    assert.equal(classifyCondition("used"), "USED");
    assert.equal(classifyCondition(undefined), "UNKNOWN");
  });
});