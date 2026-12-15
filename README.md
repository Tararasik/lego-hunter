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

## Railway

**Free plan:** IaC provisions **postgres** + **web** only (2 services). See [`.railway/README.md`](.railway/README.md) for `railway link`, `railway config plan`, and `railway config apply`.

| Service | Role |
|---------|------|
| **postgres** | Database |
| **web** | API + UI (`npm start`, migrate on pre-deploy) |

OLX sync on Free (no cron services): from repo root with `railway link`:

```bash
railway run --service web npm run sync:full
```

One-off after deploy:

```bash
railway run --service web npm run import:rebrickable
```

Add dedicated cron services in `.railway/railway.ts` after upgrading to Hobby.

## Useful scripts

| Script | Purpose |
|--------|---------|
| `npm run sync:full` | Full OLX harvest (both search queries) |
| `npm run sync:incremental` | New ads, default query |
| `npm run sync:incremental:uk` | New ads, `лего технік` |
| `npm run reauthenticity` | Re-apply authenticity classifier to DB |
| `npm run rematch` | Re-link ads to sets |