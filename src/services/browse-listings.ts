import { prisma } from "../db/prisma.js";
import type { BrowseListingsQuery, BrowseSort } from "../server/browse-query.js";
import { listingStaleBefore } from "../server/browse-query.js";

export type BrowseListingRow = {
  linkId: string | null;
  adId: string;
  setNumber: string | null;
  setNameEn: string | null;
  matchMethod: string | null;
  price: number | null;
  title: string;
  url: string;
  condition: string;
  authenticity: string;
  listingKind: string;
  lastSeenAt: Date;
  setLinkCount: number;
  isStale: boolean;
};

export type BrowseListingsResult = {
  filters: Omit<BrowseListingsQuery, "activeSince"> & { activeSince: string };
  total: number;
  rows: Array<
    Omit<BrowseListingRow, "lastSeenAt"> & { lastSeenAt: string }
  >;
};

function adWhereFromQuery(query: BrowseListingsQuery) {
  const staleBefore = listingStaleBefore();

  const lastSeenAt = query.staleOnly
    ? { gte: query.activeSince, lt: staleBefore }
    : { gte: query.activeSince };

  const where = {
    lastSeenAt,
    authenticity: { in: [...query.authenticity] },
    condition: { in: [...query.condition] },
    listingKind: { in: [...query.listingKind] },
    ...(query.titleQuery
      ? { title: { contains: query.titleQuery, mode: "insensitive" as const } }
      : {}),
  };

  return { where, staleBefore };
}

async function adIdsLinkedToMultipleSets(): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ adId: string }[]>`
    SELECT "adId" FROM "AdSet" GROUP BY "adId" HAVING COUNT(*) > 1
  `;
  return rows.map((row) => row.adId);
}

function orderByForSort(sort: BrowseSort) {
  switch (sort) {
    case "price_asc":
      return [{ ad: { price: "asc" as const } }, { id: "asc" as const }];
    case "price_desc":
      return [{ ad: { price: "desc" as const } }, { id: "asc" as const }];
    case "title_asc":
      return [{ ad: { title: "asc" as const } }, { id: "asc" as const }];
    case "seen_desc":
    default:
      return [{ ad: { lastSeenAt: "desc" as const } }, { id: "asc" as const }];
  }
}

export async function browseListings(
  query: BrowseListingsQuery
): Promise<BrowseListingsResult> {
  const { where, staleBefore } = adWhereFromQuery(query);

  if (query.unlinkedOnly) {
    const adWhere = {
      ...where,
      adSets: { none: {} },
    };

    if (query.bundleOnly) {
      return emptyResult(query);
    }

    const [total, ads] = await Promise.all([
      prisma.ad.count({ where: adWhere }),
      prisma.ad.findMany({
        where: adWhere,
        orderBy:
          query.sort === "price_asc"
            ? { price: "asc" }
            : query.sort === "price_desc"
              ? { price: "desc" }
              : query.sort === "title_asc"
                ? { title: "asc" }
                : { lastSeenAt: "desc" },
        skip: query.offset,
        take: query.limit,
        select: {
          id: true,
          title: true,
          url: true,
          price: true,
          condition: true,
          authenticity: true,
          listingKind: true,
          lastSeenAt: true,
          _count: { select: { adSets: true } },
        },
      }),
    ]);

    const rows = ads.map((ad) => toRow(null, ad, staleBefore));
    return wrapResult(query, total, rows);
  }

  const linkWhere: {
    matchMethod: { in: BrowseListingsQuery["matchMethod"] };
    ad: ReturnType<typeof adWhereFromQuery>["where"];
    legoSet?: { setNumber: string };
    adId?: { in: string[] };
  } = {
    matchMethod: { in: [...query.matchMethod] },
    ad: where,
    ...(query.setNumber
      ? { legoSet: { setNumber: query.setNumber } }
      : {}),
  };

  if (query.bundleOnly) {
    const bundleIds = await adIdsLinkedToMultipleSets();
    if (bundleIds.length === 0) {
      return emptyResult(query);
    }
    Object.assign(linkWhere, { adId: { in: bundleIds } });
  }

  const [total, links] = await Promise.all([
    prisma.adSet.count({ where: linkWhere }),
    prisma.adSet.findMany({
      where: linkWhere,
      orderBy: orderByForSort(query.sort),
      skip: query.offset,
      take: query.limit,
      select: {
        id: true,
        matchMethod: true,
        legoSet: { select: { setNumber: true, nameEn: true } },
        ad: {
          select: {
            id: true,
            title: true,
            url: true,
            price: true,
            condition: true,
            authenticity: true,
            listingKind: true,
            lastSeenAt: true,
            _count: { select: { adSets: true } },
          },
        },
      },
    }),
  ]);

  const rows = links.map((link) => toRow(link, link.ad, staleBefore));
  return wrapResult(query, total, rows);
}

function toRow(
  link: {
    id: string;
    matchMethod: string;
    legoSet: { setNumber: string; nameEn: string | null };
  } | null,
  ad: {
    id: string;
    title: string;
    url: string;
    price: number | null;
    condition: string;
    authenticity: string;
    listingKind: string;
    lastSeenAt: Date;
    _count: { adSets: number };
  },
  staleBefore: Date
) {
  return {
    linkId: link?.id ?? null,
    adId: ad.id,
    setNumber: link?.legoSet.setNumber ?? null,
    setNameEn: link?.legoSet.nameEn ?? null,
    matchMethod: link?.matchMethod ?? null,
    price: ad.price,
    title: ad.title,
    url: ad.url,
    condition: ad.condition,
    authenticity: ad.authenticity,
    listingKind: ad.listingKind,
    lastSeenAt: ad.lastSeenAt,
    setLinkCount: ad._count.adSets,
    isStale: ad.lastSeenAt < staleBefore,
  };
}

function emptyResult(query: BrowseListingsQuery): BrowseListingsResult {
  return wrapResult(query, 0, []);
}

function wrapResult(
  query: BrowseListingsQuery,
  total: number,
  rows: BrowseListingRow[]
): BrowseListingsResult {
  return {
    filters: {
      activeDays: query.activeDays,
      activeSince: query.activeSince.toISOString(),
      authenticity: query.authenticity,
      condition: query.condition,
      listingKind: query.listingKind,
      matchMethod: query.matchMethod,
      setNumber: query.setNumber,
      titleQuery: query.titleQuery,
      unlinkedOnly: query.unlinkedOnly,
      bundleOnly: query.bundleOnly,
      staleOnly: query.staleOnly,
      limit: query.limit,
      offset: query.offset,
      sort: query.sort,
    },
    total,
    rows: rows.map((row) => ({
      ...row,
      lastSeenAt: row.lastSeenAt.toISOString(),
    })),
  };
}