# Railway Infrastructure as Code

This folder defines the **lego-tracker** Railway project on the Free tier: **postgres** + **web** only (max 3 services per project). OLX sync is run manually via `railway run`.

## Prerequisites

- [Railway CLI](https://docs.railway.com/develop/cli) **5.42.1+** (`railway --version`)

  ```bash
  npm i -g @railway/cli    # quickest if you have Node
  # or: brew install railway
  ```

- `npm install` in the repo (adds the `railway` dev dependency for TypeScript types used by `railway.ts`)

## Link and preview

```bash
railway login
railway link          # pick existing lego-hunter project + environment
railway config plan   # review adds/changes — read carefully
```

**Already have services in the dashboard?** Import first so names and resources match:

```bash
railway config pull
# merge into railway.ts, then plan again
```

`plan` is safe (read-only). Destructive lines (delete service/volume) need an explicit review before apply.

## Apply

```bash
railway config apply
```

Non-interactive (e.g. CI): see [Railway IaC docs](https://docs.railway.com/infrastructure-as-code).

## After first deploy

One-off catalog load (Railway shell or temporary service):

```bash
npm run import:rebrickable
```

Cron services must **exit** when sync finishes; they use `restartPolicyType: NEVER`.

## Cutover from dashboard-only

If any service still uses `railway.toml` / `railway.json`, run `railway config migrate` or clear the Config File path before IaC can manage that service.