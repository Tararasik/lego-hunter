/** Trailing slash required: `new URL("/lego/...", base)` drops `/api/v3` from the path. */
const API_ROOT = "https://rebrickable.com/api/v3/";

const MIN_INTERVAL_MS = 1100;

let lastRequestAt = 0;

export class RebrickableApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RebrickableApiError";
    this.status = status;
  }
}

function apiKey(): string {
  const key = process.env.REBRICKABLE_API_KEY?.trim();
  if (!key) {
    throw new RebrickableApiError(
      503,
      "REBRICKABLE_API_KEY is not configured on the server"
    );
  }
  return key;
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function throttle() {
  const now = Date.now();
  const wait = MIN_INTERVAL_MS - (now - lastRequestAt);
  if (wait > 0) {
    await sleep(wait);
  }
  lastRequestAt = Date.now();
}

interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface RebrickableSetJson {
  set_num: string;
  name: string;
  year: number;
  num_parts: number;
  set_img_url: string | null;
  theme_id: number;
}

export interface RebrickableSetPartJson {
  id: number;
  inv_part_id: number;
  quantity: number;
  is_spare: boolean;
  element_id: string | null;
  part: {
    part_num: string;
    name: string;
    part_img_url: string | null;
  };
  color: {
    id: number;
    name: string;
    rgb: string | null;
  };
}

async function rebrickableGet<T>(path: string, attempt = 0): Promise<T> {
  await throttle();

  const url = new URL(path, API_ROOT);
  const response = await fetch(url, {
    headers: {
      Authorization: `key ${apiKey()}`,
      Accept: "application/json",
    },
  });

  if (response.status === 429 && attempt < 3) {
    const retrySec = Number(response.headers.get("Retry-After") ?? "2");
    await sleep(Math.max(retrySec, 2) * 1000);
    return rebrickableGet(path, attempt + 1);
  }

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // ignore
    }
    throw new RebrickableApiError(
      response.status,
      `Rebrickable API ${response.status}: ${detail}`
    );
  }

  return (await response.json()) as T;
}

/** Candidate `set_num` values to try (Rebrickable usually uses `-1` suffix). */
export function rebrickableSetNumCandidates(normalizedSetNumber: string): string[] {
  if (/-\d+$/.test(normalizedSetNumber)) {
    return [normalizedSetNumber];
  }
  return [`${normalizedSetNumber}-1`, normalizedSetNumber];
}

export async function fetchRebrickableSet(
  rebrickableSetNum: string
): Promise<RebrickableSetJson> {
  return rebrickableGet<RebrickableSetJson>(
    `lego/sets/${encodeURIComponent(rebrickableSetNum)}/`
  );
}

export async function resolveRebrickableSetNum(
  normalizedSetNumber: string
): Promise<{ rebrickableSetNum: string; set: RebrickableSetJson }> {
  const candidates = rebrickableSetNumCandidates(normalizedSetNumber);
  let lastError: RebrickableApiError | undefined;

  for (const candidate of candidates) {
    try {
      const set = await fetchRebrickableSet(candidate);
      return { rebrickableSetNum: set.set_num, set };
    } catch (error) {
      if (error instanceof RebrickableApiError && error.status === 404) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }

  throw (
    lastError ??
    new RebrickableApiError(
      404,
      `Set ${normalizedSetNumber} was not found on Rebrickable`
    )
  );
}

export async function fetchAllSetParts(
  rebrickableSetNum: string
): Promise<RebrickableSetPartJson[]> {
  const parts: RebrickableSetPartJson[] = [];
  let page = 1;

  for (;;) {
    const path =
      `lego/sets/${encodeURIComponent(rebrickableSetNum)}/parts/` +
      `?page=${page}&page_size=1000&inc_part_details=1&inc_color_details=1`;

    const body = await rebrickableGet<Paginated<RebrickableSetPartJson>>(path);
    parts.push(...body.results);

    if (!body.next) {
      break;
    }
    page += 1;
  }

  return parts;
}