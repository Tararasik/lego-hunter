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