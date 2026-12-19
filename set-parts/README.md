# set-parts

Rebrickable inventory API + DB cache and parts checklist UI. Kept in this folder so it can be split into its own repo or package later.

| Area | Path |
|------|------|
| Server | `set-parts/server/` |
| Web | `set-parts/web/` |
| CLI | `set-parts/scripts/cache-set-parts.ts` |
| DB models | `prisma/schema.prisma` (block labeled `set-parts`) |

Host app wiring:

- `src/server/http-server.ts` → `tryHandleSetPartsApi`
- `web/src/App.tsx` → `setPartsRoutes()` + nav link `/parts`
- `web/src/pages/SetPage.tsx` → `SetPartsChecklistLink`

Routes: **`/parts`** (all sets with saved checklist in this browser), **`/sets/:setNumber/parts`** (one checklist).

Env: `REBRICKABLE_API_KEY`. Prefetch: `npm run cache:set-parts -- <setNumber>…`

**Import another site’s checklist:** open `/sets/<setNumber>/parts` (inventory must be cached), use **Import checklist JSON**. JSON may be an **array** (duplicate/empty copies of the same set are merged; highest `found` wins). Or offline:

```bash
npm run convert:checklist -- /path/to/export.json
```

Paste the printed `localStorage.setItem(...)` lines into the browser console on `localhost:5173` (needs `REBRICKABLE_API_KEY` + DB cache for each set).