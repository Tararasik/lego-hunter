/**
 * Curated title patterns for ads that omit set numbers.
 * Patterns are case-insensitive; set must exist in the Technic catalog.
 */
export const SET_ALIAS_RULES: ReadonlyArray<{
  setNumber: string;
  patterns: RegExp[];
}> = [
  {
    setNumber: "42154",
    patterns: [/2022\s+ford\s+gt/i, /ford\s+gt\s+2022/i, /lego\s+technic\s+2022\s+ford\s+gt/i],
  },
  {
    setNumber: "42096",
    patterns: [
      /porsche\s+911\s+rsr/i,
      /911\s+rsr/i,
    ],
  },
  {
    setNumber: "42125",
    patterns: [/ferrari\s+488\s+gte/i, /488\s+gte/i],
  },
  {
    setNumber: "42158",
    patterns: [
      /perseverance/i,
      /персеверанс/i,
      /mars\s+rover/i,
      /марсоход/i,
    ],
  },
  {
    setNumber: "42115",
    patterns: [/lamborghini\s+si[aá]n/i, /sian\s+fkp/i],
  },
  {
    setNumber: "42110",
    patterns: [/land\s+rover\s+defender/i, /defender\s+42110/i],
  },
  {
    setNumber: "42083",
    patterns: [/bugatti\s+chiron/i],
  },
  {
    setNumber: "42056",
    patterns: [/porsche\s+911\s+gt3\s+rs/i],
  },
];