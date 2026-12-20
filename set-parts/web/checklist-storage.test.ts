import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clampCollected } from "./checklist-storage.js";

describe("clampCollected", () => {
  it("clamps to 0..lineQty", () => {
    assert.equal(clampCollected(-1, 4), 0);
    assert.equal(clampCollected(2, 4), 2);
    assert.equal(clampCollected(9, 4), 4);
  });
});