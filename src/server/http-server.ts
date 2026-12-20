import { createReadStream, existsSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../db/prisma.js";
import { browseListings } from "../services/browse-listings.js";
import {
  BEST_VALUE_KITS_DEFAULT_PAGE_SIZE,
  BEST_VALUE_KITS_MAX_PAGE_SIZE,
  getBestValueKits,
} from "../services/best-value-kits.js";
import { getLegoSetMarketSnapshot } from "../services/lego-set-market.js";
import { BrowseQueryError, browseOptionsFromSearchParams } from "./browse-query.js";
import {
  MarketQueryError,
  marketOptionsFromSearchParams,
  normalizeSetNumberParam,
} from "./market-query.js";
import { legoSetMarketSnapshotToJson } from "./serialize-snapshot.js";
import {
  LegoSetPartsError,
  tryHandleSetPartsApi,
} from "../../set-parts/server/http.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = join(__dirname, "../..");
const webDist = join(repoRoot, "web/dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

function sendJson(
  res: import("node:http").ServerResponse,
  status: number,
  body: unknown
) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function handleApi(
  pathname: string,
  searchParams: URLSearchParams,
  res: import("node:http").ServerResponse
) {
  if (pathname === "/api/kits/best-value") {
    const daysRaw = searchParams.get("days");
    let activeSince: Date | undefined;

    if (daysRaw != null && daysRaw !== "") {
      const days = Number(daysRaw);
      if (!Number.isFinite(days) || days < 1) {
        sendJson(res, 400, { error: 'Query "days" must be a positive number' });
        return;
      }
      activeSince = new Date();
      activeSince.setDate(activeSince.getDate() - days);
    }

    const limitRaw = searchParams.get("limit");
    const offsetRaw = searchParams.get("offset");
    let limit = BEST_VALUE_KITS_DEFAULT_PAGE_SIZE;
    let offset = 0;

    if (limitRaw != null && limitRaw !== "") {
      limit = Number(limitRaw);
      if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > BEST_VALUE_KITS_MAX_PAGE_SIZE
      ) {
        sendJson(res, 400, {
          error: `"limit" must be an integer from 1 to ${BEST_VALUE_KITS_MAX_PAGE_SIZE}`,
        });
        return;
      }
    }

    if (offsetRaw != null && offsetRaw !== "") {
      offset = Number(offsetRaw);
      if (!Number.isInteger(offset) || offset < 0) {
        sendJson(res, 400, { error: '"offset" must be a non-negative integer' });
        return;
      }
    }

    const result = await getBestValueKits({ activeSince, limit, offset });
    sendJson(res, 200, {
      activeDays: result.activeDays,
      minPctBelowMedian: result.minPctBelowMedian,
      kits: result.kits,
      total: result.total,
      limit: result.limit,
      offset: result.offset,
    });
    return;
  }

  if (pathname === "/api/listings/browse") {
    const options = browseOptionsFromSearchParams(searchParams);
    const result = await browseListings(options);
    sendJson(res, 200, result);
    return;
  }

  const marketMatch = /^\/api\/sets\/([^/]+)\/market$/.exec(pathname);
  if (marketMatch) {
    const setNumber = normalizeSetNumberParam(decodeURIComponent(marketMatch[1]!));
    const options = marketOptionsFromSearchParams(searchParams);
    const snapshot = await getLegoSetMarketSnapshot(setNumber, options);
    sendJson(res, 200, legoSetMarketSnapshotToJson(snapshot));
    return;
  }

  if (await tryHandleSetPartsApi(pathname, searchParams, res, sendJson)) {
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

function serveStatic(
  pathname: string,
  res: import("node:http").ServerResponse
): boolean {
  const safePath =
    pathname === "/" ? "/index.html" : pathname.replace(/\/$/, "") || "/index.html";

  const filePath = join(webDist, safePath);

  if (!filePath.startsWith(webDist)) {
    res.writeHead(400);
    res.end();
    return true;
  }

  let resolved = filePath;
  if (!existsSync(resolved) && !extname(resolved)) {
    resolved = join(webDist, "index.html");
  }

  if (!existsSync(resolved)) {
    return false;
  }

  const type = MIME[extname(resolved)] ?? "application/octet-stream";
  res.writeHead(200, { "Content-Type": type });
  createReadStream(resolved).pipe(res);
  return true;
}

export function startHttpServer() {
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);

  const server = createServer(async (req, res) => {
    try {
      if (!req.url) {
        res.writeHead(400);
        res.end();
        return;
      }

      const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);

      if (url.pathname.startsWith("/api/")) {
        await handleApi(url.pathname, url.searchParams, res);
        return;
      }

      if (existsSync(webDist) && serveStatic(url.pathname, res)) {
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    } catch (error) {
      if (error instanceof MarketQueryError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }

      if (error instanceof BrowseQueryError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }

      if (error instanceof LegoSetPartsError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }

      if (error instanceof Error && error.message.includes("not in the catalog")) {
        sendJson(res, 404, { error: error.message });
        return;
      }

      console.error(error);
      sendJson(res, 500, { error: "Internal server error" });
    }
  });

  server.listen(port, () => {
    console.log(`API server http://localhost:${port}`);
    if (existsSync(webDist)) {
      console.log(`Serving web build from ${webDist}`);
    }
  });

  return server;
}