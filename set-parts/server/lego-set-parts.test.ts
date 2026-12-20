import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  rebrickableSetNumCandidates,
  type RebrickableSetPartJson,
} from "./rebrickable-api.js";
import {
  mapRebrickablePartRow,
  type LegoSetPartsLine,
} from "./rebrickable-part-map.js";

describe("rebrickable API URL join", () => {
  it("resolves set paths under /api/v3", () => {
    const base = "https://rebrickable.com/api/v3/";
    const href = new URL("lego/sets/42154-1/", base).href;
    assert.equal(href, "https://rebrickable.com/api/v3/lego/sets/42154-1/");
  });
});

describe("rebrickableSetNumCandidates", () => {
  it("adds -1 suffix for bare set numbers", () => {
    assert.deepEqual(rebrickableSetNumCandidates("42154"), ["42154-1", "42154"]);
  });

  it("keeps variant suffixes", () => {
    assert.deepEqual(rebrickableSetNumCandidates("8081-1"), ["8081-1"]);
  });
});

describe("mapRebrickablePartRow", () => {
  it("maps API inventory row to cache line", () => {
    const row: RebrickableSetPartJson = {
      id: 1,
      inv_part_id: 99,
      quantity: 2,
      is_spare: false,
      element_id: "1234567",
      part: {
        part_num: "3001",
        name: "Brick 2 x 4",
        part_img_url: "https://example.test/3001.jpg",
      },
      color: { id: 0, name: "Black", rgb: "05131D" },
    };

    const line: LegoSetPartsLine = mapRebrickablePartRow(row);
    assert.equal(line.rebrickableInvPartId, 99);
    assert.equal(line.partNum, "3001");
    assert.equal(line.quantity, 2);
    assert.equal(line.isSpare, false);
    assert.equal(line.colorName, "Black");
    assert.equal(line.imgUrl, "https://example.test/3001.jpg");
  });
});