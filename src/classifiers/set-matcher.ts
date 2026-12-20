import { SET_ALIAS_RULES } from "./set-aliases.js";

export type SetMatchMethod = "SET_NUMBER" | "ALIAS" | "NAME";

export type SetMatch = {
  setNumber: string;
  method: SetMatchMethod;
};

export type LegoSetForMatch = {
  setNumber: string;
  nameEn: string | null;
};

const METHOD_RANK: Record<SetMatchMethod, number> = {
  SET_NUMBER: 3,
  ALIAS: 2,
  NAME: 1,
};

// 4–5 digits, optional Rebrickable-style "-1" variant (e.g. 42154-1).
const SET_NUMBER_PATTERN = /\b\d{4,5}(?:-1)?\b/g;

const MIN_NAME_SUBSTRING_LENGTH = 12;

/** Lots, services, multi-theme dumps — no reliable single-set match from names/aliases. */
const SKIP_BROAD_MATCH_PATTERNS = [
  /одним лотом/i,
  /все разом/i,
  /всі разом/i,
  /продаю все разом/i,
  /багато наборів/i,
  /велика колекція/i,
  /колекція оригінального/i,
  /на заказ/i,
  /на замовлення/i,
  /rc система/i,
  /спаять рц/i,
  /star wars.*technic.*minecraft/i,
  /не задавайте питань.*який деталей/i,
];

export function normalizeSetNumber(token: string): string {
  return token.replace(/-1$/, "");
}

export function normalizeMatchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/lego|technic|™|®|©/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9а-яіїєґ\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractSetNumberCandidates(text: string): string[] {
  const matches = text.matchAll(SET_NUMBER_PATTERN);

  const normalized = [...matches].map((match) => normalizeSetNumber(match[0]));

  return [...new Set(normalized)];
}

export function shouldSkipBroadMatching(title: string, description: string): boolean {
  const raw = `${title} ${description}`;

  return SKIP_BROAD_MATCH_PATTERNS.some((pattern) => pattern.test(raw));
}

function matchBySetNumbers(
  text: string,
  catalog: ReadonlySet<string>
): string[] {
  return extractSetNumberCandidates(text).filter((setNumber) =>
    catalog.has(setNumber)
  );
}

function matchByAliases(
  rawText: string,
  catalog: ReadonlySet<string>
): string[] {
  const hits: string[] = [];

  for (const rule of SET_ALIAS_RULES) {
    if (!catalog.has(rule.setNumber)) continue;

    if (rule.patterns.some((pattern) => pattern.test(rawText))) {
      hits.push(rule.setNumber);
    }
  }

  return hits;
}

function catalogNameForMatch(nameEn: string): string {
  return normalizeMatchText(
    nameEn.replace(/^lego\s+technic\s*/i, "").replace(/^lego\s*/i, "")
  );
}

function matchByCatalogName(
  rawText: string,
  sets: readonly LegoSetForMatch[],
  catalog: ReadonlySet<string>
): string[] {
  const norm = normalizeMatchText(rawText);

  const hits: Array<{ setNumber: string; nameLength: number }> = [];

  for (const set of sets) {
    if (!set.nameEn || !catalog.has(set.setNumber)) continue;

    const nameNorm = catalogNameForMatch(set.nameEn);
    if (nameNorm.length < MIN_NAME_SUBSTRING_LENGTH) continue;
    if (!norm.includes(nameNorm)) continue;

    hits.push({ setNumber: set.setNumber, nameLength: nameNorm.length });
  }

  if (hits.length === 0) return [];

  hits.sort((a, b) => b.nameLength - a.nameLength);

  const best = hits[0]!.nameLength;
  const top = hits.filter(
    (hit) => hit.nameLength >= best * 0.85 && hit.nameLength >= MIN_NAME_SUBSTRING_LENGTH
  );

  if (top.length > 1) {
    return [];
  }

  return [top[0]!.setNumber];
}

function assignMethod(
  map: Map<string, SetMatchMethod>,
  setNumber: string,
  method: SetMatchMethod
) {
  const current = map.get(setNumber);
  if (!current || METHOD_RANK[method] > METHOD_RANK[current]) {
    map.set(setNumber, method);
  }
}

/**
 * Layered match with per-set method (SET_NUMBER strongest).
 */
export function matchSetsWithMethods(
  title: string,
  description: string,
  catalog: ReadonlySet<string>,
  setsForName: readonly LegoSetForMatch[] = []
): SetMatch[] {
  const raw = `${title} ${description}`;
  const methods = new Map<string, SetMatchMethod>();
  const setNumberCandidates = extractSetNumberCandidates(raw);
  /** Title cites a set id (e.g. 42222) — do not map a different set via alias/name. */
  const citesExplicitSetNumber = setNumberCandidates.length > 0;

  for (const setNumber of matchBySetNumbers(raw, catalog)) {
    assignMethod(methods, setNumber, "SET_NUMBER");
  }

  const hasCatalogSetNumber = [...methods.values()].includes("SET_NUMBER");

  if (!shouldSkipBroadMatching(title, description) && !citesExplicitSetNumber) {
    for (const setNumber of matchByAliases(raw, catalog)) {
      assignMethod(methods, setNumber, "ALIAS");
    }
  }

  if (
    !shouldSkipBroadMatching(title, description) &&
    !hasCatalogSetNumber &&
    !citesExplicitSetNumber
  ) {
    for (const setNumber of matchByCatalogName(raw, setsForName, catalog)) {
      assignMethod(methods, setNumber, "NAME");
    }
  }

  return [...methods.entries()].map(([setNumber, method]) => ({
    setNumber,
    method,
  }));
}

/**
 * Keep the strongest link(s) when an ad must not fan out to many catalog sets
 * (e.g. REPLICA listings that hit many alias/set-number tokens).
 */
export function pickStrongestSetMatches(
  matches: SetMatch[],
  title: string,
  description: string,
  max: number
): SetMatch[] {
  if (matches.length <= max) {
    return matches;
  }

  const raw = `${title} ${description}`;
  const numberOrder = extractSetNumberCandidates(raw);
  const orderIndex = new Map(
    numberOrder.map((setNumber, index) => [setNumber, index] as const)
  );

  const sorted = [...matches].sort((a, b) => {
    const rankDiff = METHOD_RANK[b.method] - METHOD_RANK[a.method];
    if (rankDiff !== 0) {
      return rankDiff;
    }

    const aIndex = orderIndex.get(a.setNumber) ?? Number.MAX_SAFE_INTEGER;
    const bIndex = orderIndex.get(b.setNumber) ?? Number.MAX_SAFE_INTEGER;
    if (aIndex !== bIndex) {
      return aIndex - bIndex;
    }

    return a.setNumber.localeCompare(b.setNumber);
  });

  return sorted.slice(0, max);
}

/** Set numbers only (legacy). */
export function matchSetsToCatalog(
  title: string,
  description: string,
  catalog: ReadonlySet<string>,
  setsForName: readonly LegoSetForMatch[] = []
): string[] {
  return matchSetsWithMethods(title, description, catalog, setsForName).map(
    (match) => match.setNumber
  );
}