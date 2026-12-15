import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { BestValueKitJson, PopularSetJson } from "../api-types.js";
import {
  formatPopularLinkCounts,
  formatUah,
  formatVsMedian,
} from "../format.js";

export function HomePage() {
  const navigate = useNavigate();
  const [setNumber, setSetNumber] = useState("");
  const [popular, setPopular] = useState<PopularSetJson[]>([]);
  const [bestValue, setBestValue] = useState<BestValueKitJson[]>([]);
  const [bestValueMeta, setBestValueMeta] = useState<{
    activeDays: number;
    minPctBelowMedian: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/sets/popular")
      .then((res) => res.json())
      .then((data: { sets: PopularSetJson[] }) => setPopular(data.sets ?? []))
      .catch(() => setPopular([]));
  }, []);

  useEffect(() => {
    fetch("/api/kits/best-value")
      .then((res) => res.json())
      .then(
        (data: {
          kits: BestValueKitJson[];
          activeDays: number;
          minPctBelowMedian: number;
        }) => {
          setBestValue(data.kits ?? []);
          if (data.activeDays != null && data.minPctBelowMedian != null) {
            setBestValueMeta({
              activeDays: data.activeDays,
              minPctBelowMedian: data.minPctBelowMedian,
            });
          }
        }
      )
      .catch(() => {
        setBestValue([]);
        setBestValueMeta(null);
      });
  }, []);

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

      {popular.length > 0 ? (
        <section className="popular">
          <h2>Popular for hunting</h2>
          <p className="muted popular-note">
            Ranked by non-replica listings; sets flooded with compat shops rank
            lower even when total volume is high.
          </p>
          <ul className="popular-grid">
            {popular.map((set) => (
              <li key={set.setNumber}>
                <Link
                  to={`/sets/${set.setNumber}?days=7`}
                  className="popular-card"
                >
                  {set.imageUrl ? (
                    <img
                      className="popular-thumb"
                      src={set.imageUrl}
                      alt=""
                    />
                  ) : (
                    <div className="img-placeholder popular-thumb" />
                  )}
                  <span className="popular-title">
                    <strong>{set.setNumber}</strong>
                    {set.nameEn ? (
                      <span className="popular-name">{set.nameEn}</span>
                    ) : null}
                  </span>
                  <span className="muted popular-links" title="First number excludes replica-tagged ads">
                    {formatPopularLinkCounts(set)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {bestValue.length > 0 ? (
        <section className="popular best-value">
          <h2>Best value kits</h2>
          <p className="muted popular-note">
            {bestValueMeta
              ? `Single-set listings at least ${bestValueMeta.minPctBelowMedian}% under the ${bestValueMeta.activeDays}-day median; difference vs median in ₴ (original + unknown, 3+ comps).`
              : "Listings well below their set median."}
          </p>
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
                      {formatVsMedian(kit.price, kit.median)}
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
        </section>
      ) : null}
    </div>
  );
}