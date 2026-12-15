import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { PopularSetJson } from "../api-types.js";
import { formatPopularLinkCounts } from "../format.js";

export function HomePage() {
  const navigate = useNavigate();
  const [setNumber, setSetNumber] = useState("");
  const [popular, setPopular] = useState<PopularSetJson[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/sets/popular")
      .then((res) => res.json())
      .then((data: { sets: PopularSetJson[] }) => setPopular(data.sets ?? []))
      .catch(() => setPopular([]));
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
    </div>
  );
}