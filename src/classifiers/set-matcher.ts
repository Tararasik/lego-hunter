// 4–5 digits, optional Rebrickable-style "-1" variant (e.g. 42154-1).
const SET_NUMBER_PATTERN = /\b\d{4,5}(?:-1)?\b/g;

export function normalizeSetNumber(token: string): string {
  return token.replace(/-1$/, "");
}

export function extractSetNumberCandidates(text: string): string[] {
  const matches = text.matchAll(SET_NUMBER_PATTERN);

  const normalized = [...matches].map((match) => normalizeSetNumber(match[0]));

  return [...new Set(normalized)];
}

export function matchSetsToCatalog(
  title: string,
  description: string,
  catalog: ReadonlySet<string>
): string[] {
  const text = `${title} ${description}`;

  return extractSetNumberCandidates(text).filter((setNumber) =>
    catalog.has(setNumber)
  );
}