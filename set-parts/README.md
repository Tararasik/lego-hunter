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