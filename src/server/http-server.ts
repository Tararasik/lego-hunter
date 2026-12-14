import { createReadStream, existsSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../db/prisma.js";
import { getLiveMarket } from "../services/live-market.js";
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
    const grouped = await prisma.adSet.groupBy({
      by: ["legoSetId"],
      _count: { _all: true },
      orderBy: { _count: { legoSetId: "desc" } },
      take: 12,
    });

    const sets = await prisma.legoSet.findMany({
      where: { id: { in: grouped.map((row) => row.legoSetId) } },
      select: { id: true, setNumber: true, nameEn: true, imageUrl: true },
    });

    const countById = new Map(
      grouped.map((row) => [row.legoSetId, row._count._all])
    );

    const popular = sets
      .map((set) => ({
        setNumber: set.setNumber,
        nameEn: set.nameEn,
        imageUrl: set.imageUrl,
        listingLinks: countById.get(set.id) ?? 0,
      }))
      .sort((a, b) => b.listingLinks - a.listingLinks);

    sendJson(res, 200, { sets: popular });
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