/**
 * Stud length from Rebrickable names for Technic beams and axles only.
 */
export function parsePartLengthLabel(partName: string): string | null {
  const name = partName.trim();
  if (!name) return null;

  const axle = name.match(/\bAxle\s+(\d+(?:\.\d+)?)\b/i);
  if (axle) return formatLength(axle[1]!);

  if (/\bbeam\b/i.test(name)) {
    const dims = name.match(/\b(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\b/i);
    if (dims) {
      const a = Number(dims[1]);
      const b = Number(dims[2]);
      return formatLength(String(Math.max(a, b)));
    }
  }

  return null;
}

function formatLength(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return Number.isInteger(n) ? String(n) : String(n);
}