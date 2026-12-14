import { startHttpServer } from "../server/http-server.js";
import { prisma } from "../db/prisma.js";

const server = startHttpServer();

function shutdown() {
  server.close();
  prisma.$disconnect().finally(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);