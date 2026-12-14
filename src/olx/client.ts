import type { OlxAd } from "./types.js";

const OLX_API_URL = "https://www.olx.ua/apigateway/graphql";

const SEARCH_QUERY = `
  query ListingSearchQuery(
    $searchParameters: [SearchParameter!] = []
    $searchOptions: SearchOptions
  ) {
    clientCompatibleListings(
      searchParameters: $searchParameters
      searchOptions: $searchOptions
    ) {
      ... on ListingSuccess {
        data {
          id
          title
          description
          url
          created_time
          last_refresh_time
          params {
            key
            value {
              __typename
              ... on PriceParam {
                value
                currency
              }
              ... on GenericParam {
                key
                label
              }
            }
          }
        }
          metadata {
  total_elements
  visible_total_count
}
      }
      ... on ListingError {
        error {
          code
          detail
          title
        }
      }
    }
  }
`;

type SearchParameters = {
  key: string;
  value: string;
};

type OlxSearchResponse = {
  data?: {
    clientCompatibleListings?: {
      __typename: string;
      data?: OlxAd[];
      metadata?: {
        total_elements: number;
        visible_total_count: number;
      };
      error?: {
        code?: string;
        detail?: string;
        title?: string;
      };
    };
  };
  errors?: Array<{
    message: string;
  }>;
};

export async function searchAds(
  query: string,
  limit = 50,
  offset = 0,
  priceFrom?: number,
  priceTo?: number
): Promise<{ ads: OlxAd[]; totalElements: number; visibleTotalCount: number }> {
  const searchParameters: SearchParameters[] = [
    { key: "offset", value: String(offset) },
    { key: "limit", value: String(limit) },
    { key: "query", value: query },
    { key: "sort_by", value: "created_at:desc" },
  ];

  if (priceFrom !== undefined) {
    searchParameters.push({
      key: "filter_float_price:from",
      value: String(priceFrom),
    });
  }

  if (priceTo !== undefined) {
    searchParameters.push({
      key: "filter_float_price:to",
      value: String(priceTo),
    });
  }

  const response = await fetch(OLX_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: SEARCH_QUERY,
      variables: {
        searchParameters,
        searchOptions: null,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`OLX API error: HTTP ${response.status}`);
  }

  const result = (await response.json()) as OlxSearchResponse;

  if (result.errors?.length) {
    throw new Error(
      `OLX GraphQL error: ${result.errors.map((e) => e.message).join("; ")}`
    );
  }

  const listings = result.data?.clientCompatibleListings;

  if (!listings) {
    throw new Error("OLX returned an unexpected response");
  }

  if (listings.__typename === "ListingError") {
    throw new Error(
      `OLX search error: ${
        listings.error?.detail ?? listings.error?.title ?? "Unknown error"
      }`
    );
  }

  return {
    ads: listings.data ?? [],
    totalElements: listings.metadata?.total_elements ?? 0,
    visibleTotalCount: listings.metadata?.visible_total_count ?? 0,
  };
}

const PAGE_LIMIT = 50;
const MAX_RESULTS = 1000;
const INITIAL_SPLIT = 1000;

async function fetchRange(
  query: string,
  priceFrom?: number,
  priceTo?: number
): Promise<OlxAd[]> {
  const firstPage = await searchAds(query, PAGE_LIMIT, 0, priceFrom, priceTo);

  // Якщо вибірка вміщується в ліміт — завантажуємо її повністю.
  if (firstPage.visibleTotalCount <= MAX_RESULTS) {
    const ads = [...firstPage.ads];

    for (
      let offset = PAGE_LIMIT;
      offset < firstPage.totalElements;
      offset += PAGE_LIMIT
    ) {
      const page = await searchAds(
        query,
        PAGE_LIMIT,
        offset,
        priceFrom,
        priceTo
      );

      ads.push(...page.ads);
    }

    return ads;
  }

  // Визначаємо точку поділу.
  let split: number;

  if (priceFrom === undefined && priceTo === undefined) {
    split = INITIAL_SPLIT;
  } else if (priceFrom === undefined) {
    split = Math.floor(priceTo! / 2);
  } else if (priceTo === undefined) {
    split = Math.max(priceFrom + 1, priceFrom * 2);
  } else {
    split = Math.floor((priceFrom + priceTo) / 2);
  }

  // Перевіряємо, чи діапазон ще можна поділити.
  if (
    (priceFrom !== undefined && split <= priceFrom) ||
    (priceTo !== undefined && split >= priceTo)
  ) {
    throw new Error(
      `Cannot split price range: ${priceFrom}–${priceTo}. ` +
        `More than ${MAX_RESULTS} results may have the same price.`
    );
  }

  // Ділимо на два діапазони.
  const lower = await fetchRange(query, priceFrom, split);
  const upper = await fetchRange(query, split + 1, priceTo);

  return [...lower, ...upper];
}

export async function fetchAllAds(query: string): Promise<OlxAd[]> {
  const ads = await fetchRange(query);

  // Прибираємо дублікати за ID.
  return [...new Map(ads.map((ad) => [String(ad.id), ad])).values()];
}

export async function fetchNewAds(
  query: string,
  knownIds: ReadonlySet<string>
): Promise<OlxAd[]> {
  const firstPage = await searchAds(query, PAGE_LIMIT, 0);
  const newAds = new Map<string, OlxAd>();

  function processPage(ads: OlxAd[]): boolean {
    for (const ad of ads) {
      const id = String(ad.id);

      if (knownIds.has(id)) {
        return true;
      }

      newAds.set(id, ad);
    }

    return false;
  }

  if (processPage(firstPage.ads)) {
    return [...newAds.values()];
  }

  for (
    let offset = PAGE_LIMIT;
    offset < firstPage.totalElements;
    offset += PAGE_LIMIT
  ) {
    const page = await searchAds(query, PAGE_LIMIT, offset);

    if (processPage(page.ads)) {
      break;
    }

    if (page.ads.length === 0) {
      break;
    }
  }

  return [...newAds.values()];
}
