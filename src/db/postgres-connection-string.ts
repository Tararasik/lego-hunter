/**
 * Railway Postgres: prefer DATABASE_URL (in-project / linked service).
 * Local dev via `railway link` often uses PG* + RAILWAY_TCP_PROXY_*.
 * Build-time `prisma generate` needs no real DB — use a placeholder when unset.
 */
const BUILD_PLACEHOLDER =
  "postgresql://build:build@127.0.0.1:5432/build?schema=public";

export function postgresConnectionString(options?: {
  allowPlaceholder?: boolean;
}): string {
  const direct = process.env.DATABASE_URL?.trim();
  if (direct) {
    return direct;
  }

  const {
    PGUSER,
    PGPASSWORD,
    PGDATABASE,
    PGHOST,
    PGPORT,
    RAILWAY_TCP_PROXY_DOMAIN,
    RAILWAY_TCP_PROXY_PORT,
  } = process.env;

  const host = PGHOST ?? RAILWAY_TCP_PROXY_DOMAIN;
  const port = PGPORT ?? RAILWAY_TCP_PROXY_PORT ?? "5432";

  if (PGUSER && PGPASSWORD && PGDATABASE && host) {
    return (
      `postgresql://${encodeURIComponent(PGUSER)}:${encodeURIComponent(
        PGPASSWORD
      )}` + `@${host}:${port}/${PGDATABASE}`
    );
  }

  if (options?.allowPlaceholder) {
    return BUILD_PLACEHOLDER;
  }

  throw new Error(
    "Missing PostgreSQL environment variables (DATABASE_URL or PGUSER/PGPASSWORD/PGDATABASE + host)"
  );
}