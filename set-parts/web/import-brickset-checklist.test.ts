import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  importExternalChecklist,
  mergeChecklistEntries,
  normalizeExternalSetNumber,
  parseExternalChecklistEntries,
} from "./import-brickset-checklist.js";
import type { LegoSetPartsSnapshotJson } from "./api-types.js";

const lines: LegoSetPartsSnapshotJson["lines"] = [
  {
    rebrickableInvPartId: 100,
    partNum: "3701",
    colorId: 1,
    quantity: 2,
    isSpare: false,
    partName: "Technic Brick 1 x 4",
    colorName: "Tan",
    colorRgb: null,
    imgUrl: null,
    elementId: "4234365",
  },
  {
    rebrickableInvPartId: 101,
    partNum: "18654",
    colorId: 2,
    quantity: 2,
    isSpare: false,
    partName: "Pin Connector",
    colorName: "White",
    colorRgb: null,
    imgUrl: null,
    elementId: "6550155",
  },
];

describe("normalizeExternalSetNumber", () => {
  it("strips -1 suffix", () => {
    assert.equal(normalizeExternalSetNumber("42133-1"), "42133");
  });
});

describe("mergeChecklistEntries", () => {
  it("merges duplicate sets and keeps higher found", () => {
    const merged = mergeChecklistEntries([
      {
        brickset: { setNumber: "42133-1", name: "A" },
        brickParts: [],
      },
      {
        brickset: { setNumber: "42133-1", name: "B" },
        brickParts: [
          {
            elementId: "4234365",
            partNumber: "3701",
            colorName: "Tan",
            quantity: 2,
            found: 2,
          },
        ],
      },
    ]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]!.brickParts.length, 1);
    assert.equal(merged[0]!.brickParts[0]!.found, 2);
  });
});

describe("parseExternalChecklistEntries", () => {
  it("merges array exports", () => {
    const entries = parseExternalChecklistEntries([
      { brickset: { setNumber: "42133-1" }, brickParts: [] },
      {
        brickset: { setNumber: "42133-1" },
        brickParts: [
          {
            partNumber: "x",
            colorName: "Red",
            quantity: 1,
            found: 1,
          },
        ],
      },
    ]);
    assert.equal(entries.length, 1);
    assert.equal(entries[0]!.brickParts.length, 1);
  });

  it("reads brickParts nested under brickset", () => {
    const entries = parseExternalChecklistEntries([
      {
        checklistId: "42133-1-1",
        brickset: {
          setNumber: "42133-1",
          name: "Telehandler",
          brickParts: [
            {
              partNumber: "3701",
              colorName: "Tan",
              quantity: 2,
              found: 1,
            },
          ],
        },
      },
    ]);
    assert.equal(entries.length, 1);
    assert.equal(entries[0]!.brickParts[0]!.partNumber, "3701");
  });
});

describe("importExternalChecklist", () => {
  it("matches by element id and sets found counts", () => {
    const payload = [
      {
        checklistId: "42133-1-1",
        brickset: { setNumber: "42133-1", name: "Telehandler" },
        brickParts: [
          {
            elementId: "4234365",
            partNumber: "3701",
            colorName: "Tan",
            quantity: 2,
            found: 2,
          },
          {
            elementId: "6550155",
            partNumber: "18654",
            colorName: "White",
            quantity: 2,
            found: 1,
          },
        ],
      },
    ];

    const result = importExternalChecklist(payload, lines, "42133");
    assert.equal(result.setNumberMismatch, false);
    assert.equal(result.matchedLines, 2);
    assert.deepEqual(result.counts, { 100: 2, 101: 1 });
    assert.equal(result.unmatched.length, 0);
  });
});