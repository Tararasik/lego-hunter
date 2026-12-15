import { defineRailway, github, postgres, project, service } from "railway/iac";

const repo = github("Tararasik/lego-hunter");

/** Matches `src/db/prisma.ts` and `prisma7.config.ts` (Railway Postgres references). */
function databaseEnv(db: ReturnType<typeof postgres>) {
  return {
    DATABASE_URL: db.env.DATABASE_URL,
    PGUSER: db.env.PGUSER,
    PGPASSWORD: db.env.PGPASSWORD,
    PGDATABASE: db.env.PGDATABASE,
    PGHOST: db.env.PGHOST,
    PGPORT: db.env.PGPORT,
  };
}

const cronBuild = "npm ci && npx prisma generate";

export default defineRailway(() => {
  const db = postgres("postgres");

  const web = service("web", {
    source: repo,
    build: "npm ci && npx prisma generate && npm run web:build",
    preDeploy: "npx prisma migrate deploy",
    start: "npm start",
    env: databaseEnv(db),
  });

  const syncFull = service("sync-full", {
    source: repo,
    build: cronBuild,
    start: "npm run sync:full",
    deploy: {
      cronSchedule: "0 5 * * *",
      restartPolicyType: "NEVER",
    },
    env: databaseEnv(db),
  });

  return project("lego-tracker", {
    resources: [db, web, syncFull],
  });
});