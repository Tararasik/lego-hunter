import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { LegoSetPartsSnapshotJson } from "./api-types.js";
import {
  hasAnyCollected,
  progressFromCounts,
  type ChecklistProgress,
} from "./checklist-progress.js";
import {
  listChecklistSetNumbers,
  loadCollectedCounts,
} from "./checklist-storage.js";
import "./set-parts.css";

interface ChecklistRow {
  setNumber: string;
  setName: string | null;
  progress: ChecklistProgress | null;
  loading: boolean;
  error: string | null;
}

function formatPct(pieces: number, total: number): string {
  if (total <= 0) return "—";
  return `${Math.round((pieces / total) * 100)}%`;
}

export function PartsChecklistsPage() {
  const [rows, setRows] = useState<ChecklistRow[]>([]);

  useEffect(() => {
    const setNumbers = listChecklistSetNumbers().filter((setNumber) =>
      hasAnyCollected(loadCollectedCounts(setNumber))
    );

    if (setNumbers.length === 0) {
      setRows([]);
      return;
    }

    setRows(
      setNumbers.map((setNumber) => ({
        setNumber,
        setName: null,
        progress: null,
        loading: true,
        error: null,
      }))
    );

    let cancelled = false;

    void Promise.all(
      setNumbers.map(async (setNumber) => {
        const counts = loadCollectedCounts(setNumber);
        try {
          const res = await fetch(
            `/api/sets/${encodeURIComponent(setNumber)}/parts`
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? res.statusText);
          }
          const data = body as LegoSetPartsSnapshotJson;
          const progress = progressFromCounts(counts, data.lines);
          return {
            setNumber,
            setName: data.setName,
            progress,
            loading: false,
            error: null,
          } satisfies ChecklistRow;
        } catch (err) {
          return {
            setNumber,
            setName: null,
            progress: null,
            loading: false,
            error: err instanceof Error ? err.message : "Failed to load",
          } satisfies ChecklistRow;
        }
      })
    ).then((loaded) => {
      if (!cancelled) {
        setRows(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="parts-checklists-page">
      <p className="breadcrumb">
        <Link to="/">Home</Link>
      </p>

      <h1>Parts checklists</h1>
      <p className="muted browse-intro">
        Sets with saved progress in this browser. Open a set to edit counts or
        import from JSON on the checklist page.
      </p>

      {rows.length === 0 ? (
        <p className="muted">
          No checklists yet. Open{" "}
          <Link to="/sets/42133/parts">a set parts page</Link>, track parts, or
          import <code>parts.json</code>.
        </p>
      ) : (
        <div className="parts-table-wrap">
          <table className="parts-table parts-checklists-table">
            <thead>
              <tr>
                <th>Set</th>
                <th>Progress</th>
                <th>Lines</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.setNumber}>
                  <td>
                    <Link to={`/sets/${row.setNumber}/parts`}>
                      <strong>{row.setNumber}</strong>
                    </Link>
                    {row.setName ? (
                      <>
                        <br />
                        <span className="muted">{row.setName}</span>
                      </>
                    ) : null}
                  </td>
                  <td>
                    {row.loading ? (
                      <span className="muted">Loading…</span>
                    ) : row.error ? (
                      <span className="error">{row.error}</span>
                    ) : row.progress ? (
                      <>
                        {row.progress.pieces} / {row.progress.totalPieces} pcs
                        <span className="muted">
                          {" "}
                          ({formatPct(row.progress.pieces, row.progress.totalPieces)})
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {row.progress && !row.loading && !row.error
                      ? `${row.progress.linesDone} / ${row.progress.totalLines}`
                      : "—"}
                  </td>
                  <td>
                    <Link to={`/sets/${row.setNumber}/parts`}>Checklist →</Link>
                    {" · "}
                    <Link to={`/sets/${row.setNumber}`}>Market</Link>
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