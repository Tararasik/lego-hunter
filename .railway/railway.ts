import { defineRailway, github, postgres, project, service } from "railway/iac";

const repo = github("Tararasik/lego-hunter");

/** Matches `src/db/prisma.ts` and `prisma7.config.ts` (Railway Postgres references). */
function databaseEnv(db: ReturnType<typeof postgres>) {
  return {
    PGUSER: db.env.PGUSER,
    PGPASSWORD: db.env.PGPASSWORD,
    PGDATABASE: db.env.PGDATABASE,
    RAILWAY_TCP_PROXY_DOMAIN: db.env.RAILWAY_TCP_PROXY_DOMAIN,
    RAILWAY_TCP_PROXY_PORT: db.env.RAILWAY_TCP_PROXY_PORT,
  };
}

/**
 * Free plan: up to 3 services per project — keep postgres + web only.
 * Run OLX sync manually: railway run --service web npm run sync:full
 * Upgrade + restore crons in git history when ready.
 */
export default defineRailway(() => {
  const db = postgres("postgres");

  const web = service("web", {
    source: repo,
    build: "npm ci && npx prisma generate && npm run web:build",
    preDeploy: "npx prisma migrate deploy",
    start: "npm start",
    env: databaseEnv(db),
  });

  return project("lego-tracker", {
    resources: [db, web],
  });
});