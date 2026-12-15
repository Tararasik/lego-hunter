import { config as loadEnv } from "dotenv";

loadEnv({ quiet: true });

/**
 * Railway Postgres: private host inside deployed containers; TCP proxy for local CLI.
 * Build-time `prisma generate` needs no real DB — use a placeholder when unset.
 */
const BUILD_PLACEHOLDER =
  "postgresql://build:build@127.0.0.1:5432/build?schema=public";

/** `prisma init` leaves this in .env; must not beat Railway PG* vars. */
function isPrismaInitPlaceholder(url: string): boolean {
  return /localhost:5432\/mydb/i.test(url) && /johndoe|randompassword/i.test(url);
}

/**
 * True only inside a running Railway deployment (web shell, cron, web process).
 * `railway run` from your laptop sets project/service ids but not replica — still local.
 */
function canUsePrivateRailwayNetwork(): boolean {
  return Boolean(process.env.RAILWAY_REPLICA_ID);
}

function isPrivateRailwayHost(host: string): boolean {
  return host.includes(".railway.internal");
}

function buildPgUrl(
  user: string,
  password: string,
  host: string,
  port: string,
  database: string
): string {
  return (
    `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}` +
    `@${host}:${port}/${database}`
  );
}

function tcpProxyEndpoint(): { host: string; port: string } | null {
  const host = process.env.RAILWAY_TCP_PROXY_DOMAIN?.trim();
  if (!host) return null;
  return { host, port: process.env.RAILWAY_TCP_PROXY_PORT?.trim() ?? "5432" };
}

function urlViaTcpProxy(
  user: string,
  password: string,
  database: string
): string | null {
  const tcp = tcpProxyEndpoint();
  if (!tcp) return null;
  return buildPgUrl(user, password, tcp.host, tcp.port, database);
}

export function postgresConnectionString(options?: {
  allowPlaceholder?: boolean;
}): string {
  const {
    PGUSER,
    PGPASSWORD,
    PGDATABASE,
    PGHOST,
    PGPORT,
  } = process.env;

  const direct = process.env.DATABASE_URL?.trim();
  const validDirect = Boolean(direct && !isPrismaInitPlaceholder(direct));

  if (canUsePrivateRailwayNetwork() && validDirect) {
    return direct!;
  }

  if (
    validDirect &&
    direct!.includes(".railway.internal") &&
    !canUsePrivateRailwayNetwork()
  ) {
    const proxied =
      PGUSER && PGPASSWORD && PGDATABASE
        ? urlViaTcpProxy(PGUSER, PGPASSWORD, PGDATABASE)
        : null;
    if (proxied) return proxied;
    if (options?.allowPlaceholder) {
      return BUILD_PLACEHOLDER;
    }
  }

  let host = PGHOST ?? process.env.RAILWAY_TCP_PROXY_DOMAIN;
  let port = PGPORT ?? process.env.RAILWAY_TCP_PROXY_PORT ?? "5432";

  if (
    host &&
    isPrivateRailwayHost(host) &&
    !canUsePrivateRailwayNetwork()
  ) {
    const tcp = tcpProxyEndpoint();
    if (tcp) {
      host = tcp.host;
      port = tcp.port;
    }
  }

  if (PGUSER && PGPASSWORD && PGDATABASE && host) {
    if (
      isPrivateRailwayHost(host) &&
      !canUsePrivateRailwayNetwork()
    ) {
      const proxied = urlViaTcpProxy(PGUSER, PGPASSWORD, PGDATABASE);
      if (proxied) return proxied;
      if (options?.allowPlaceholder) {
        return BUILD_PLACEHOLDER;
      }
      throw new Error(
        "Cannot use postgres.railway.internal from your machine. Add RAILWAY_TCP_PROXY_DOMAIN and RAILWAY_TCP_PROXY_PORT to .env (Railway Postgres → Connect), or run the command in a Railway service shell after deploy."
      );
    }
    return buildPgUrl(PGUSER, PGPASSWORD, host, port, PGDATABASE);
  }

  if (validDirect) {
    if (
      direct!.includes(".railway.internal") &&
      !canUsePrivateRailwayNetwork() &&
      options?.allowPlaceholder
    ) {
      return BUILD_PLACEHOLDER;
    }
    return direct!;
  }

  if (options?.allowPlaceholder) {
    return BUILD_PLACEHOLDER;
  }

  throw new Error(
    "Missing PostgreSQL environment variables (DATABASE_URL or PGUSER/PGPASSWORD/PGDATABASE + host)."
  );
}