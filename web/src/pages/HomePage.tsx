import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { BestValueKitJson, BestValueKitsJson } from "../api-types.js";
import { formatPctBelow, formatUah } from "../format.js";

const BEST_VALUE_PAGE_SIZE = 25;

export function HomePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [setNumber, setSetNumber] = useState("");
  const [bestValue, setBestValue] = useState<BestValueKitJson[]>([]);
  const [bestValueMeta, setBestValueMeta] = useState<{
    activeDays: number;
    minPctBelowMedian: number;
    total: number;
    limit: number;
    offset: number;
  } | null>(null);
  const [loadingBestValue, setLoadingBestValue] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const offset = Number(searchParams.get("offset") ?? "0");
  const limit = Number(searchParams.get("limit") ?? String(BEST_VALUE_PAGE_SIZE));
  const safeOffset = Number.isFinite(offset) && offset >= 0 ? offset : 0;
  const safeLimit =
    Number.isFinite(limit) && limit > 0 ? limit : BEST_VALUE_PAGE_SIZE;

  useEffect(() => {
    const params = new URLSearchParams({
      limit: String(safeLimit),
      offset: String(safeOffset),
    });
    setLoadingBestValue(true);
    fetch(`/api/kits/best-value?${params}`)
      .then((res) => res.json())
      .then((data: BestValueKitsJson) => {
        setBestValue(data.kits ?? []);
        if (data.activeDays != null && data.minPctBelowMedian != null) {
          setBestValueMeta({
            activeDays: data.activeDays,
            minPctBelowMedian: data.minPctBelowMedian,
            total: data.total ?? 0,
            limit: data.limit ?? safeLimit,
            offset: data.offset ?? safeOffset,
          });
        } else {
          setBestValueMeta(null);
        }
      })
      .catch(() => {
        setBestValue([]);
        setBestValueMeta(null);
      })
      .finally(() => setLoadingBestValue(false));
  }, [safeLimit, safeOffset]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = setNumber.trim().replace(/-1$/, "");
    if (!/^\d{4,5}$/.test(trimmed)) {
      setError("Enter a 4–5 digit Technic set number (e.g. 42154)");
      return;
    }
    setError(null);
    navigate(`/sets/${trimmed}?days=7`);
  }

  const canPrev = safeOffset > 0;
  const canNext =
    bestValueMeta != null && safeOffset + safeLimit < bestValueMeta.total;

  function bestValuePager(className?: string) {
    return (
      <div className={className ? `browse-pager ${className}` : "browse-pager"}>
        <button
          type="button"
          disabled={!canPrev || loadingBestValue}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.set("limit", String(BEST_VALUE_PAGE_SIZE));
            next.set("offset", String(Math.max(0, safeOffset - safeLimit)));
            setSearchParams(next);
          }}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!canNext || loadingBestValue}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.set("limit", String(BEST_VALUE_PAGE_SIZE));
            next.set("offset", String(safeOffset + safeLimit));
            setSearchParams(next);
          }}
        >
          Next
        </button>
      </div>
    );
  }

  return (
    <div className="home">
      <h1>LEGO Hunter — live OLX market by set</h1>
      <p className="muted">
        Median and listings from synced classifieds. Run sync jobs to refresh data.
      </p>

      <form className="search-form" onSubmit={onSubmit}>
        <label htmlFor="setNumber">Set number</label>
        <div className="search-row">
          <input
            id="setNumber"
            name="setNumber"
            inputMode="numeric"
            placeholder="42154"
            value={setNumber}
            onChange={(e) => setSetNumber(e.target.value)}
          />
          <button type="submit">View market</button>
        </div>
        {error ? <p className="error">{error}</p> : null}
      </form>

      {loadingBestValue && bestValue.length === 0 ? (
        <p className="muted">Loading best value kits…</p>
      ) : null}

      {bestValue.length > 0 || (bestValueMeta != null && bestValueMeta.total > 0) ? (
        <section className="popular best-value">
          <h2>Best value kits</h2>
          <p className="muted popular-note">
            {bestValueMeta
              ? `Single-set listings at least ${bestValueMeta.minPctBelowMedian}% under the ${bestValueMeta.activeDays}-day median; % vs median (original + unknown, 3+ comps).`
              : "Listings well below their set median."}
          </p>

          {bestValueMeta ? (
            <p className="muted browse-meta">
              {bestValueMeta.total.toLocaleString("uk-UA")} set(s) · showing{" "}
              {bestValue.length > 0 ? bestValueMeta.offset + 1 : 0}–
              {bestValueMeta.offset + bestValue.length}
            </p>
          ) : null}

          {bestValuePager()}

          {bestValue.length === 0 && !loadingBestValue ? (
            <p className="muted">No kits on this page.</p>
          ) : null}

          <ul className="popular-grid">
            {bestValue.map((kit) => (
              <li key={kit.adId}>
                <div className="popular-card value-card">
                  <Link
                    to={`/sets/${kit.setNumber}?days=7&sort=deal`}
                    className="value-card-set"
                  >
                    {kit.imageUrl ? (
                      <img
                        className="popular-thumb"
                        src={kit.imageUrl}
                        alt=""
                      />
                    ) : (
                      <div className="img-placeholder popular-thumb" />
                    )}
                    <span className="popular-title">
                      <strong>{kit.setNumber}</strong>
                      {kit.nameEn ? (
                        <span className="popular-name">{kit.nameEn}</span>
                      ) : null}
                    </span>
                  </Link>
                  <p className="value-prices">
                    <span className="deal value-price">
                      {formatUah(kit.price)}
                    </span>
                    <span className="muted value-median">
                      median {formatUah(kit.median)}
                    </span>
                    <span
                      className="deal value-vs-median"
                      title="Compared to set median"
                    >
                      {formatPctBelow(kit.pctBelowMedian)}
                    </span>
                  </p>
                  <a
                    href={kit.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="value-listing-title"
                  >
                    {kit.title}
                  </a>
                </div>
              </li>
            ))}
          </ul>

          {bestValuePager("best-value-pager-bottom")}
        </section>
      ) : null}
    </div>
  );
}