import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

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

const connectionString =
  `postgresql://${encodeURIComponent(PGUSER)}:${encodeURIComponent(
    PGPASSWORD
  )}` + `@${RAILWAY_TCP_PROXY_DOMAIN}:${RAILWAY_TCP_PROXY_PORT}/${PGDATABASE}`;

const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });
