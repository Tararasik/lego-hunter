import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePartLengthLabel } from "./parse-part-length-label.js";

describe("parsePartLengthLabel", () => {
  it("parses axle length", () => {
    assert.equal(parsePartLengthLabel("Technic, Axle 5 with Stop"), "5");
    assert.equal(parsePartLengthLabel("Technic, Axle 12 Notched"), "12");
  });

  it("parses technic beams from N x M", () => {
    assert.equal(parsePartLengthLabel("Technic, Beam 1 x 15"), "15");
    assert.equal(parsePartLengthLabel("Technic, Beam 1 x 3 Thick"), "3");
  });

  it("ignores liftarms, pins, bars, and connector L labels", () => {
    assert.equal(
      parsePartLengthLabel("Technic, Liftarm Thick 1 x 7"),
      null
    );
    assert.equal(
      parsePartLengthLabel(
        "Technic, Pin 3 with Friction Ridges Lengthwise and Stop Bush"
      ),
      null
    );
    assert.equal(parsePartLengthLabel("Technic, Bar 1L with Stud"), null);
    assert.equal(
      parsePartLengthLabel(
        "Technic, Axle and Pin Connector Perpendicular 3L with 2 Pin Holes"
      ),
      null
    );
  });

  it("skips generic bricks", () => {
    assert.equal(parsePartLengthLabel("Technic Brick 1 x 4"), null);
  });
});