import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyListingKind } from "./listing-kind-classifier.js";

type Case = {
  title: string;
  description?: string;
  expected:
    | "FULL_KIT"
    | "ACCESSORY"
    | "BOX_ONLY"
    | "INSTRUCTIONS_ONLY"
    | "PART"
    | "PARTS_BY_WEIGHT"
    | "LOT";
};

const CASES: Case[] = [
  {
    title: "LEGO Technic Ferrari 42154 зібраний",
    description: "Повний набір у коробці",
    expected: "FULL_KIT",
  },
  {
    title: "деталі на вагу lego technic",
    description: "150 грн/кг",
    expected: "PARTS_BY_WEIGHT",
  },
  {
    title: "коробка від 42154",
    description: "Тільки коробка, без деталей",
    expected: "BOX_ONLY",
  },
  {
    title: "інструкція від 42096",
    description: "",
    expected: "INSTRUCTIONS_ONLY",
  },
  {
    title: "альтернативна інструкція для 42115",
    description: "",
    expected: "ACCESSORY",
  },
  {
    title:
      "Рамка для LEGO Technic Ford F-150 Raptor 42126 Форд Раптор Лего Техник",
    description: "",
    expected: "ACCESSORY",
  },
  {
    title: "Продаю одним лотом technic",
    description: "Два набори разом",
    expected: "LOT",
  },
  {
    title: "тільки деталь з набору 42154",
    description: "",
    expected: "PART",
  },
  {
    title: "коробка відправка Новою поштою",
    description: "Повний конструктор 42154",
    expected: "FULL_KIT",
  },
];

describe("classifyListingKind", () => {
  for (const { title, description = "", expected } of CASES) {
    it(`${expected} ← ${title}`, () => {
      assert.equal(classifyListingKind({ title, description }), expected);
    });
  }
});