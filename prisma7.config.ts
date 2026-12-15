import "dotenv/config";
import { defineConfig } from "prisma/config";
import { postgresConnectionString } from "./src/db/postgres-connection-string.js";

const databaseUrl = postgresConnectionString({ allowPlaceholder: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});