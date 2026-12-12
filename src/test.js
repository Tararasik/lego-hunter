
const query = `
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
            }
          }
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

const response = await fetch(
  "https://www.olx.ua/apigateway/graphql",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query,
      variables: {
        searchParameters: [
          { key: "offset", value: "0" },
          { key: "limit", value: "5" },
          { key: "query", value: "lego technic" },
          { key: "sort_by", value: "created_at:desc" },
        ],
        searchOptions: null,
      },
    }),
  }
);

console.log("HTTP status:", response.status);

const result = await response.json();
console.log(JSON.stringify(result, null, 2));
