import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnectionString } from "./postgres-connection-string.js";

const connectionString = postgresConnectionString();
const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });