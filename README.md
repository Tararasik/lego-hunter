# lego-hunter

OLX Ukraine LEGO Technic hunter — sync, match, classify, live market UI.

## Local dev

```bash
npm install
npx prisma migrate deploy
npm run import:rebrickable   # first time / catalog refresh
npm run dev                  # API :3001 + Vite
```

Requires Postgres env vars expected by `src/db/prisma.ts` (see Railway link below for the same names on hosted Postgres).

For the **parts checklist** (`set-parts/` — Rebrickable API + DB cache), add a [Rebrickable API key](https://rebrickable.com/api/) to `.env`:

```bash
REBRICKABLE_API_KEY=your_key_here
```

Prefetch inventories for your kits (once per set, then served from cache):

```bash
npm run cache:set-parts -- 42154 42099
# force Rebrickable refetch:
npm run cache:set-parts -- --refresh 42154
```

In the UI: `/sets/<setNumber>/parts` — checkmarks are stored in this browser only (`localStorage`).

## Railway

**Railway:** IaC provisions **postgres** + **web** + **sync-full** (3 services — Free limit). See [`.railway/README.md`](.railway/README.md) for `railway link`, `railway config plan`, and `railway config apply`.

| Service | Role |
|---------|------|
| **postgres** | Database |
| **web** | API + UI (`npm start`, migrate on pre-deploy) |
| **sync-full** | Daily OLX harvest (`0 5 * * *` UTC), no public domain |

Manual sync if needed:

```bash
railway run --service sync-full npm run sync:full
```

One-off after deploy:

```bash
railway run --service web npm run import:rebrickable
```

## Useful scripts

| Script | Purpose |
|--------|---------|
| `npm run sync:full` | Full OLX harvest (both search queries) |
| `npm run sync:incremental` | New ads, default query |
| `npm run sync:incremental:uk` | New ads, `лего технік` |
| `npm run reauthenticity` | Re-apply authenticity classifier to DB |
| `npm run relisting-kind` | Re-apply listing-kind classifier (accessory, box, parts, lot, …) |
| `npm run replica-flood-report` | List sets with high REPLICA share (tune strict supercar set list) |
| `npm run rematch` | Re-link ads to sets |
| `npm run cache:set-parts` | Fetch Rebrickable inventory into DB cache |