import "dotenv/config";
import { defineConfig } from "prisma/config";

const {
  PGUSER,
  PGPASSWORD,
  RAILWAY_TCP_PROXY_DOMAIN,
  RAILWAY_TCP_PROXY_PORT,
  PGDATABASE,
} = process.env;

if (
  !PGUSER ||
  !PGPASSWORD ||
  !RAILWAY_TCP_PROXY_DOMAIN ||
  !RAILWAY_TCP_PROXY_PORT ||
  !PGDATABASE
) {
  throw new Error("Missing PostgreSQL environment variables");
}

const databaseUrl =
  `postgresql://${encodeURIComponent(PGUSER)}:${encodeURIComponent(
    PGPASSWORD
  )}` + `@${RAILWAY_TCP_PROXY_DOMAIN}:${RAILWAY_TCP_PROXY_PORT}/${PGDATABASE}`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});
