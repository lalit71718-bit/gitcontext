import { PrismaClient } from "@prisma/client";

// One shared client for the whole process, so we do not exhaust database connections
export const db = new PrismaClient();
