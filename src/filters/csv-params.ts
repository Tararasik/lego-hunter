export function parseCsvParam<T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: readonly T[]
): T[] {
  if (raw == null || raw === "") {
    return [...fallback];
  }

  const parts = raw
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);

  const picked = parts.filter((p): p is T =>
    (allowed as readonly string[]).includes(p)
  );

  return picked.length > 0 ? picked : [...fallback];
}

export function listsEqual(
  a: readonly string[],
  b: readonly string[]
): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((item) => setB.has(item));
}