import { normalizeSetNumberParam } from "../../src/server/market-query.js";
import {
  getLegoSetPartsSnapshot,
  LegoSetPartsError,
} from "./lego-set-parts.js";
import { legoSetPartsSnapshotToJson } from "./serialize-set-parts.js";

export { LegoSetPartsError };

const PARTS_PATH = /^\/api\/sets\/([^/]+)\/parts$/;

type SendJson = (
  res: import("node:http").ServerResponse,
  status: number,
  body: unknown
) => void;

export async function tryHandleSetPartsApi(
  pathname: string,
  searchParams: URLSearchParams,
  res: import("node:http").ServerResponse,
  sendJson: SendJson
): Promise<boolean> {
  const match = PARTS_PATH.exec(pathname);
  if (!match) {
    return false;
  }

  const setNumber = normalizeSetNumberParam(decodeURIComponent(match[1]!));
  const forceRefresh = searchParams.get("refresh") === "1";
  const snapshot = await getLegoSetPartsSnapshot(setNumber, { forceRefresh });
  sendJson(res, 200, legoSetPartsSnapshotToJson(snapshot));
  return true;
}