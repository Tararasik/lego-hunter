import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { LegoSetPartsSnapshotJson } from "./api-types.js";
import { progressFromCounts } from "./checklist-progress.js";
import {
  clampCollected,
  collectedForLine,
  loadCollectedCounts,
  saveCollectedCounts,
  type CollectedCounts,
} from "./checklist-storage.js";
import { importExternalChecklist } from "./import-brickset-checklist.js";
import { parsePartLengthLabel } from "./parse-part-length-label.js";
import "./set-parts.css";

export function SetPartsPage() {
  const { setNumber } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<LegoSetPartsSnapshotJson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hideSpares, setHideSpares] = useState(true);
  const [collected, setCollected] = useState<CollectedCounts>({});
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const refresh = searchParams.get("refresh") === "1";

  const apiUrl = useMemo(() => {
    const q = refresh ? "?refresh=1" : "";
    return `/api/sets/${encodeURIComponent(setNumber ?? "")}/parts${q}`;
  }, [setNumber, refresh]);

  useEffect(() => {
    if (!setNumber) return;
    setCollected(loadCollectedCounts(setNumber));
  }, [setNumber]);

  useEffect(() => {
    if (!setNumber) return;
    setLoading(true);
    setError(null);

    const controller = new AbortController();

    fetch(apiUrl, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error ?? res.statusText);
        }
        return body as LegoSetPartsSnapshotJson;
      })
      .then((body) => {
        setData(body);
        setCollected((prev) => {
          const loaded = loadCollectedCounts(setNumber, body.lines);
          return Object.keys(loaded).length > 0 ? loaded : prev;
        });
        if (refresh) {
          const next = new URLSearchParams(searchParams);
          next.delete("refresh");
          setSearchParams(next, { replace: true });
        }
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return;
        setData(null);
        setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [apiUrl, refresh, searchParams, setNumber, setSearchParams]);

  const visibleLines = useMemo(() => {
    if (!data) return [];
    return hideSpares
      ? data.lines.filter((line) => !line.isSpare)
      : data.lines;
  }, [data, hideSpares]);

  const progress = useMemo(() => {
    if (!data) {
      return { pieces: 0, totalPieces: 0, linesDone: 0, totalLines: 0 };
    }
    return progressFromCounts(collected, data.lines);
  }, [data, collected]);

  function adjustLine(invPartId: number, lineQty: number, delta: number) {
    if (!setNumber) return;
    setCollected((prev) => {
      const current = collectedForLine(prev, invPartId);
      const nextQty = clampCollected(current + delta, lineQty);
      const next: CollectedCounts = { ...prev };
      if (nextQty === 0) {
        delete next[invPartId];
      } else {
        next[invPartId] = nextQty;
      }
      saveCollectedCounts(setNumber, next);
      return next;
    });
  }

  function requestRefresh() {
    const next = new URLSearchParams(searchParams);
    next.set("refresh", "1");
    setSearchParams(next);
  }

  async function handleImportFile(file: File) {
    if (!setNumber || !data) return;
    setImportMessage(null);

    try {
      const text = await file.text();
      const payload: unknown = JSON.parse(text);
      const result = importExternalChecklist(
        payload,
        data.lines,
        setNumber,
        collected
      );

      if (result.setNumberMismatch) {
        const proceed = window.confirm(
          `JSON is for set ${result.externalSetNumber}, but you are on ${setNumber}. Import anyway?`
        );
        if (!proceed) {
          return;
        }
      }

      saveCollectedCounts(setNumber, result.counts);
      setCollected(result.counts);

      const unmatchedNote =
        result.unmatched.length > 0
          ? ` ${result.unmatched.length} parts could not be matched.`
          : "";
      setImportMessage(
        `Imported ${result.matchedLines} lines (${Object.keys(result.counts).length} with counts).${unmatchedNote}`
      );
    } catch (err) {
      setImportMessage(
        err instanceof Error ? err.message : "Import failed"
      );
    }
  }

  if (loading) {
    return <p className="muted">Loading parts…</p>;
  }

  if (error) {
    return (
      <div className="error-block">
        <p className="error">{error}</p>
        <Link to={setNumber ? `/sets/${setNumber}` : "/"}>← Back</Link>
      </div>
    );
  }

  if (!data || !setNumber) {
    return null;
  }

  const title = data.setName
    ? `${data.setNumber} — ${data.setName}`
    : data.setNumber;

  return (
    <div className="set-parts-page">
      <p className="breadcrumb">
        <Link to="/">Home</Link>
        {" · "}
        <Link to="/parts">All checklists</Link>
        {" · "}
        <Link to={`/sets/${setNumber}`}>Market</Link>
      </p>

      <div className="set-parts-header">
        <h1>Parts · {title}</h1>
        <p className="muted meta">
          {data.summary.requiredLineCount} required lines ·{" "}
          {data.summary.requiredPartQuantity} pcs ·{" "}
          {data.summary.spareLineCount} spare lines · Rebrickable{" "}
          {data.rebrickableSetNum} · cached{" "}
          {new Date(data.fetchedAt).toLocaleString()}
          {data.fromCache ? "" : " (refreshed)"}
        </p>
        <p className="parts-progress">
          Have {progress.pieces} / {progress.totalPieces} pcs ·{" "}
          {progress.linesDone} / {progress.totalLines} lines complete
        </p>
        <div className="parts-toolbar">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={hideSpares}
              onChange={(e) => setHideSpares(e.target.checked)}
            />
            Hide spare parts
          </label>
          <button type="button" className="btn-secondary" onClick={requestRefresh}>
            Refresh from Rebrickable
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="parts-import-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleImportFile(file);
              }
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => importInputRef.current?.click()}
          >
            Import checklist JSON
          </button>
        </div>
        {importMessage ? (
          <p className="parts-import-message muted">{importMessage}</p>
        ) : null}
      </div>

      <p className="muted parts-grid-hint">Tap a tile +1 · right-click −1</p>
      <div className="parts-grid">
        {visibleLines.map((line) => {
          const have = collectedForLine(collected, line.rebrickableInvPartId);
          const missing = Math.max(0, line.quantity - have);
          const complete = missing === 0;
          const lengthLabel = parsePartLengthLabel(line.partName);

          return (
            <button
              key={line.rebrickableInvPartId}
              type="button"
              className={
                "parts-tile" +
                (line.isSpare ? " parts-tile--spare" : "") +
                (complete ? " parts-tile--complete" : "")
              }
              title={`${line.partNum} · ${line.colorName} · ${line.partName}`}
              aria-label={`${line.partName}, ${line.colorName}, missing ${missing}, have ${have} of ${line.quantity}. Click to add one.`}
              onClick={() =>
                adjustLine(line.rebrickableInvPartId, line.quantity, 1)
              }
              onContextMenu={(e) => {
                e.preventDefault();
                if (have > 0) {
                  adjustLine(line.rebrickableInvPartId, line.quantity, -1);
                }
              }}
            >
              {line.imgUrl ? (
                <img
                  className="parts-tile-img"
                  src={line.imgUrl}
                  alt=""
                  loading="lazy"
                />
              ) : (
                <span className="parts-tile-img parts-tile-img--placeholder" />
              )}
              {lengthLabel ? (
                <span
                  className={
                    "parts-tile-length" +
                    (lengthLabel.length > 2 || lengthLabel.includes(".")
                      ? " parts-tile-length--wide"
                      : "")
                  }
                  aria-hidden
                >
                  {lengthLabel}
                </span>
              ) : null}
              {missing > 0 ? (
                <span className="parts-tile-missing" aria-hidden>
                  {missing}
                </span>
              ) : null}
              <span className="parts-tile-ratio" aria-hidden>
                {have}/{line.quantity}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}