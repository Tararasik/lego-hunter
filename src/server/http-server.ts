import { createReadStream, existsSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../db/prisma.js";
import { browseListings } from "../services/browse-listings.js";
import { getBestValueKits } from "../services/best-value-kits.js";
import { getLiveMarket } from "../services/live-market.js";
import { BrowseQueryError, browseOptionsFromSearchParams } from "./browse-query.js";
import {
  MarketQueryError,
  marketOptionsFromSearchParams,
  normalizeSetNumberParam,
} from "./market-query.js";
import { snapshotToJson } from "./serialize-snapshot.js";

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
  if (pathname === "/api/sets/popular") {
    const POPULAR_LIMIT = 20;
    /** Ignore sets with too few hunter-eligible links to rank meaningfully. */
    const MIN_MARKET_LINKS = 10;

    const [totalGrouped, marketGrouped] = await Promise.all([
      prisma.adSet.groupBy({
        by: ["legoSetId"],
        _count: { _all: true },
      }),
      prisma.adSet.groupBy({
        by: ["legoSetId"],
        where: {
          ad: { authenticity: { in: ["ORIGINAL", "UNKNOWN"] } },
        },
        _count: { _all: true },
      }),
    ]);

    const marketById = new Map(
      marketGrouped.map((row) => [row.legoSetId, row._count._all])
    );
    const totalById = new Map(
      totalGrouped.map((row) => [row.legoSetId, row._count._all])
    );

    const ranked = [...totalById.keys()]
      .map((legoSetId) => {
        const marketListingLinks = marketById.get(legoSetId) ?? 0;
        const listingLinks = totalById.get(legoSetId) ?? 0;
        const hunterScore =
          listingLinks > 0
            ? (marketListingLinks * marketListingLinks) / listingLinks
            : 0;

        return { legoSetId, marketListingLinks, listingLinks, hunterScore };
      })
      .filter((row) => row.marketListingLinks >= MIN_MARKET_LINKS)
      .sort(
        (a, b) =>
          b.hunterScore - a.hunterScore ||
          b.marketListingLinks - a.marketListingLinks
      )
      .slice(0, POPULAR_LIMIT);

    const sets = await prisma.legoSet.findMany({
      where: { id: { in: ranked.map((row) => row.legoSetId) } },
      select: { id: true, setNumber: true, nameEn: true, imageUrl: true },
    });

    const setById = new Map(sets.map((set) => [set.id, set]));

    const popular = ranked
      .map((row) => {
        const set = setById.get(row.legoSetId);
        if (!set) return null;

        const replicaListingLinks =
          row.listingLinks - row.marketListingLinks;

        return {
          setNumber: set.setNumber,
          nameEn: set.nameEn,
          imageUrl: set.imageUrl,
          marketListingLinks: row.marketListingLinks,
          listingLinks: row.listingLinks,
          replicaListingLinks,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row != null);

    sendJson(res, 200, { sets: popular });
    return;
  }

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

    const result = await getBestValueKits({ activeSince });
    sendJson(res, 200, {
      activeDays: result.activeDays,
      minPctBelowMedian: result.minPctBelowMedian,
      kits: result.kits,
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
    const snapshot = await getLiveMarket(setNumber, options);
    sendJson(res, 200, snapshotToJson(snapshot));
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