import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { BrowseListingsJson } from "../api-types.js";
import {
  authFromSearchParamsBrowse,
  authenticityQueryValueBrowse,
  condFromSearchParamsBrowse,
  KIND_VALUES,
  kindFromSearchParams,
  kindQueryValue,
  MATCH_VALUES,
  matchFromSearchParams,
  matchQueryValue,
  SORT_VALUES,
  type KindValue,
  type MatchValue,
  type SortValue,
} from "../browse-filters.js";
import { AuthenticityBadge } from "../components/AuthenticityBadge.js";
import { FilterCheckboxes } from "../components/FilterCheckboxes.js";
import { ListingKindBadge } from "../components/ListingKindBadge.js";
import { formatDate, formatUah } from "../format.js";
import {
  AUTH_VALUES,
  COND_VALUES,
  conditionQueryValue,
  type AuthValue,
  type CondValue,
} from "../market-filters.js";

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<BrowseListingsJson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [titleDraft, setTitleDraft] = useState(searchParams.get("q") ?? "");
  const [setDraft, setSetDraft] = useState(searchParams.get("set") ?? "");

  const apiUrl = useMemo(() => {
    const q = searchParams.toString();
    return `/api/listings/browse${q ? `?${q}` : ""}`;
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(apiUrl)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? res.statusText);
        return body as BrowseListingsJson;
      })
      .then(setData)
      .catch((err: Error) => {
        setData(null);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [apiUrl]);

  const days = searchParams.get("days") ?? "30";
  const sort = (searchParams.get("sort") ?? "seen_desc") as SortValue;
  const limit = Number(searchParams.get("limit") ?? "100");
  const offset = Number(searchParams.get("offset") ?? "0");

  const authSelected = authFromSearchParamsBrowse(searchParams) as AuthValue[];
  const condSelected = condFromSearchParamsBrowse(searchParams) as CondValue[];
  const kindSelected = kindFromSearchParams(searchParams);
  const matchSelected = matchFromSearchParams(searchParams);

  const unlinked = searchParams.get("unlinked") === "1";
  const bundle = searchParams.get("bundle") === "1";
  const stale = searchParams.get("stale") === "1";

  function updateParams(mutate: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams);
    mutate(next);
    next.delete("offset");
    setSearchParams(next);
  }

  function setAuthSelected(next: AuthValue[]) {
    updateParams((p) => {
      const q = authenticityQueryValueBrowse(next);
      if (q == null) p.delete("authenticity");
      else p.set("authenticity", q);
    });
  }

  function setCondSelected(next: CondValue[]) {
    updateParams((p) => {
      const q = conditionQueryValue(next);
      if (q == null) p.delete("condition");
      else p.set("condition", q);
    });
  }

  function setKindSelected(next: KindValue[]) {
    updateParams((p) => {
      const q = kindQueryValue(next);
      if (q == null) p.delete("kind");
      else p.set("kind", q);
    });
  }

  function setMatchSelected(next: MatchValue[]) {
    updateParams((p) => {
      const q = matchQueryValue(next);
      if (q == null) p.delete("match");
      else p.set("match", q);
    });
  }

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    updateParams((p) => {
      const q = titleDraft.trim();
      const set = setDraft.trim().replace(/-1$/, "");
      if (q) p.set("q", q);
      else p.delete("q");
      if (set && /^\d{4,5}$/.test(set)) p.set("set", set);
      else p.delete("set");
    });
  }

  const canPrev = offset > 0;
  const canNext = data != null && offset + limit < data.total;

  return (
    <div className="browse-page">
      <p className="breadcrumb">
        <Link to="/">Home</Link>
      </p>

      <h1>Browse listings</h1>
      <p className="muted browse-intro">
        One row per ad–set link (or unlinked ads). Inspect classifier and matcher
        output; filters sync to the URL.
      </p>

      <form className="browse-search" onSubmit={onSearchSubmit}>
        <label>
          Title contains
          <input
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="chiron, коробка, ‼"
          />
        </label>
        <label>
          Set number
          <input
            value={setDraft}
            onChange={(e) => setSetDraft(e.target.value)}
            inputMode="numeric"
            placeholder="42154"
          />
        </label>
        <button type="submit">Apply search</button>
      </form>

      <div className="control-row">
        <label>
          Active days{" "}
          <select
            value={days}
            onChange={(e) =>
              updateParams((p) => p.set("days", e.target.value))
            }
          >
            <option value="7">7</option>
            <option value="14">14</option>
            <option value="30">30</option>
            <option value="90">90</option>
          </select>
        </label>
        <label>
          Sort{" "}
          <select
            value={sort}
            onChange={(e) =>
              updateParams((p) => p.set("sort", e.target.value))
            }
          >
            {SORT_VALUES.map((value) => (
              <option key={value} value={value}>
                {value.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          Page size{" "}
          <select
            value={String(limit)}
            onChange={(e) =>
              updateParams((p) => p.set("limit", e.target.value))
            }
          >
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="200">200</option>
            <option value="500">500</option>
          </select>
        </label>
      </div>

      <div className="filter-bar browse-toggles">
        <label className="filter-check">
          <input
            type="checkbox"
            checked={unlinked}
            onChange={(e) =>
              updateParams((p) => {
                if (e.target.checked) p.set("unlinked", "1");
                else p.delete("unlinked");
              })
            }
          />
          Unlinked only
        </label>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={bundle}
            onChange={(e) =>
              updateParams((p) => {
                if (e.target.checked) p.set("bundle", "1");
                else p.delete("bundle");
              })
            }
          />
          Multi-set ads only
        </label>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={stale}
            onChange={(e) =>
              updateParams((p) => {
                if (e.target.checked) p.set("stale", "1");
                else p.delete("stale");
              })
            }
          />
          Stale only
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
        <FilterCheckboxes
          label="Match method"
          values={MATCH_VALUES}
          selected={matchSelected}
          onChange={(next) => setMatchSelected(next as MatchValue[])}
        />
      </div>

      {loading ? <p className="muted">Loading…</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {data ? (
        <>
          <p className="muted browse-meta">
            {data.total.toLocaleString("uk-UA")} row(s) · showing{" "}
            {data.rows.length > 0 ? offset + 1 : 0}–
            {offset + data.rows.length} · last {data.filters.activeDays} days
          </p>

          <div className="browse-pager">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set("offset", String(Math.max(0, offset - limit)));
                setSearchParams(next);
              }}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set("offset", String(offset + limit));
                setSearchParams(next);
              }}
            >
              Next
            </button>
          </div>

          {data.rows.length === 0 ? (
            <p className="muted">No rows match filters.</p>
          ) : (
            <div className="table-wrap">
              <table className="listings-table browse-table">
                <thead>
                  <tr>
                    <th>Set</th>
                    <th>Match</th>
                    <th>Price</th>
                    <th>Auth.</th>
                    <th>Kind</th>
                    <th>Cond.</th>
                    <th>Links</th>
                    <th>Title</th>
                    <th>Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr
                      key={row.linkId ?? row.adId}
                      className={[
                        row.setLinkCount > 1 ? "row-bundle" : "",
                        row.isStale ? "row-stale" : "",
                        row.matchMethod === "ALIAS" ? "row-alias" : "",
                      ]
                        .filter(Boolean)
                        .join(" ") || undefined}
                    >
                      <td>
                        {row.setNumber ? (
                          <Link to={`/sets/${row.setNumber}?days=${days}`}>
                            {row.setNumber}
                          </Link>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        {row.matchMethod ? (
                          <span className="badge">{row.matchMethod}</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="num">{formatUah(row.price)}</td>
                      <td>
                        <AuthenticityBadge value={row.authenticity} />
                      </td>
                      <td>
                        <ListingKindBadge value={row.listingKind} />
                      </td>
                      <td>{row.condition}</td>
                      <td className="num">
                        {row.setLinkCount > 1 ? (
                          <span title="Sets linked to this ad">
                            ×{row.setLinkCount}
                          </span>
                        ) : (
                          "1"
                        )}
                      </td>
                      <td className="browse-title">
                        <a href={row.url} target="_blank" rel="noreferrer">
                          {row.title}
                        </a>
                      </td>
                      <td className="muted">
                        {formatDate(row.lastSeenAt)}
                        {row.isStale ? " · stale" : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}