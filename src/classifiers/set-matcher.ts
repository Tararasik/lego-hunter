const SET_NUMBER_PATTERN = /\b[48]\d{4}\b/g;

export function extractSetNumberCandidates(text: string): string[] {
  const matches = text.matchAll(SET_NUMBER_PATTERN);

  return [...new Set([...matches].map((match) => match[0]))];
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