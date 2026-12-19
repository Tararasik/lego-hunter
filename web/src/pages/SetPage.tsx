import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { LegoSetMarketSnapshotJson } from "../api-types.js";
import { FilterCheckboxes } from "../components/FilterCheckboxes.js";
import { AuthenticityBadge } from "../components/AuthenticityBadge.js";
import { ListingKindBadge } from "../components/ListingKindBadge.js";
import {
  formatDate,
  formatPctBelow,
  formatPriceDrop,
  formatUah,
} from "../format.js";
import {
  KIND_VALUES,
  type KindValue,
} from "../browse-filters.js";
import { SetPartsChecklistLink } from "@set-parts/SetPartsChecklistLink.js";
import {
  AUTH_VALUES,
  authFromSearchParams,
  authenticityQueryValue,
  COND_VALUES,
  condFromSearchParams,
  conditionQueryValue,
  formatFilterList,
  kindFromSearchParamsMarket,
  kindQueryValueMarket,
  type AuthValue,
  type CondValue,
} from "../market-filters.js";

function useMarketQuery(): string {
  const [searchParams] = useSearchParams();
  return searchParams.toString();
}

export function SetPage() {
  const { setNumber } = useParams();
  const query = useMarketQuery();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<LegoSetMarketSnapshotJson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const apiUrl = useMemo(() => {
    const q = query ? `?${query}` : "";
    return `/api/sets/${encodeURIComponent(setNumber ?? "")}/market${q}`;
  }, [setNumber, query]);

  useEffect(() => {
    if (!setNumber) return;
    setLoading(true);
    setError(null);

    fetch(apiUrl)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error ?? res.statusText);
        }
        return body as LegoSetMarketSnapshotJson;
      })
      .then(setData)
      .catch((err: Error) => {
        setData(null);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [apiUrl, setNumber]);

  const sort = searchParams.get("sort") ?? "price";
  const days = searchParams.get("days") ?? "7";
  const authSelected = authFromSearchParams(searchParams);
  const condSelected = condFromSearchParams(searchParams);
  const kindSelected = kindFromSearchParamsMarket(searchParams);

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (value == null || value === "") next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  }

  function setAuthSelected(next: AuthValue[]) {
    const params = new URLSearchParams(searchParams);
    const q = authenticityQueryValue(next);
    if (q == null) params.delete("authenticity");
    else params.set("authenticity", q);
    params.delete("includeReplica");
    setSearchParams(params);
  }

  function setCondSelected(next: CondValue[]) {
    const params = new URLSearchParams(searchParams);
    const q = conditionQueryValue(next);
    if (q == null) params.delete("condition");
    else params.set("condition", q);
    setSearchParams(params);
  }

  function setKindSelected(next: KindValue[]) {
    const params = new URLSearchParams(searchParams);
    const q = kindQueryValueMarket(next);
    if (q == null) params.delete("kind");
    else params.set("kind", q);
    setSearchParams(params);
  }

  if (loading) {
    return <p className="muted">Loading market…</p>;
  }

  if (error) {
    return (
      <div className="error-block">
        <p className="error">{error}</p>
        <Link to="/">← Back</Link>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { set, filters, summary } = data;
  const title = set.nameEn ? `${set.setNumber} — ${set.nameEn}` : set.setNumber;
  const lowConfidence = summary.confidence === "low";
  const nonReplicaActiveLinks =
    summary.totalActiveLinks - summary.replicaActiveLinks;

  return (
    <div className="set-page">
      <p className="breadcrumb">
        <Link to="/">Home</Link>
        {setNumber ? <SetPartsChecklistLink setNumber={setNumber} /> : null}
      </p>

      <div className="set-hero">
        {set.imageUrl ? (
          <img
            className="set-image"
            src={set.imageUrl}
            alt=""
            width={160}
            height={160}
          />
        ) : null}
        <div>
          <h1>{title}</h1>
          <p className="muted meta">
            OLX UA · active last {filters.activeDays} days · median from
            comparable pool (
            {filters.singleSetOnlyForMedian ? "single-set" : "all matched"},{" "}
            original+unknown)
            · auth: {formatFilterList(filters.authenticity)} · condition:{" "}
            {formatFilterList(filters.condition)} · kind:{" "}
            {formatFilterList(filters.listingKind)}
          </p>
        </div>
      </div>

      <div className={`summary-cards ${lowConfidence ? "summary--low" : ""}`}>
        <div className="card">
          <span className="card-label">Median</span>
          <span className="card-value">{formatUah(summary.median)}</span>
        </div>
        <div className="card">
          <span className="card-label">Min ask</span>
          <span className="card-value">{formatUah(summary.min)}</span>
        </div>
        <div className="card">
          <span className="card-label">Priced listings</span>
          <span className="card-value">
            {summary.pricedListingCount}
            <span className="card-sub"> / {summary.listingCount} filtered</span>
          </span>
        </div>
        <div className="card">
          <span className="card-label">Active index</span>
          <span className="card-value">
            {nonReplicaActiveLinks}
            <span className="card-sub">
              {" "}
              / {summary.totalActiveLinks} links
            </span>
          </span>
          {summary.replicaActiveLinks > 0 ? (
            <span className="card-note card-note--warn">
              {summary.replicaActiveLinks} replica-tagged
            </span>
          ) : null}
        </div>
        <div className="card">
          <span className="card-label">Confidence</span>
          <span className="card-value">
            {lowConfidence
              ? `Low (${summary.pricedCompsForMedian} comps)`
              : "OK"}
          </span>
        </div>
      </div>

      {lowConfidence ? (
        <p className="callout">
          Few comparable listings — deal % below median is hidden or indicative only.
        </p>
      ) : null}

      <div className="toolbar">
        <label>
          Sort{" "}
          <select
            value={sort}
            onChange={(e) => updateParam("sort", e.target.value)}
          >
            <option value="price">Price (low → high)</option>
            <option value="deal" disabled={lowConfidence}>
              Best deal first
            </option>
          </select>
        </label>
        <label>
          Active days{" "}
          <select
            value={days}
            onChange={(e) => updateParam("days", e.target.value)}
          >
            <option value="7">7</option>
            <option value="14">14</option>
            <option value="30">30</option>
          </select>
        </label>
      </div>

      <div className="filter-bar">
        <FilterCheckboxes
          label="Authenticity"
          values={AUTH_VALUES}
          selected={authSelected}
          onChange={(next) => setAuthSelected(next as AuthValue[])}
        />
        <FilterCheckboxes
          label="Condition"
          values={COND_VALUES}
          selected={condSelected}
          onChange={(next) => setCondSelected(next as CondValue[])}
        />
        <FilterCheckboxes
          label="Listing kind"
          values={KIND_VALUES}
          selected={kindSelected}
          onChange={(next) => setKindSelected(next as KindValue[])}
        />
      </div>

      {data.listings.length === 0 ? (
        <p className="muted">No active listings match current filters.</p>
      ) : (
        <div className="table-wrap">
          <table className="listings-table">
            <thead>
              <tr>
                <th>Price</th>
                <th>Cut</th>
                <th>vs median</th>
                <th>Cond.</th>
                <th>Auth.</th>
                <th>Kind</th>
                <th>Match</th>
                <th>Title</th>
                <th>Seen</th>
              </tr>
            </thead>
            <tbody>
              {data.listings.map((row) => (
                <tr
                  key={row.adId}
                  className={[
                    row.isBundle ? "row-bundle" : "",
                    row.isStale ? "row-stale" : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined}
                >
                  <td className="num">{formatUah(row.price)}</td>
                  <td className="num deal">
                    {formatPriceDrop(row.priceDropUah) || (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="num deal">
                    {formatPctBelow(row.pctBelowMedian)}
                  </td>
                  <td>{row.condition}</td>
                  <td>
                    <AuthenticityBadge value={row.authenticity} />
                  </td>
                  <td>
                    <ListingKindBadge value={row.listingKind} />
                  </td>
                  <td>
                    <span className="badge">{row.matchMethod}</span>
                    {row.isBundle ? (
                      <span className="badge badge-muted">
                        bundle×{row.setLinkCount}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <a href={row.url} target="_blank" rel="noreferrer">
                      {row.title}
                    </a>
                  </td>
                  <td className="muted" title={row.isStale ? "Not seen on latest sync" : undefined}>
                    {formatDate(row.lastSeenAt)}
                    {row.isStale ? " · stale" : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}