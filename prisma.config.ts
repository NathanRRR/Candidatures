import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7: the connection URL used by the CLI (migrate, db push, studio) lives
// here, no longer in schema.prisma. Prisma no longer loads .env itself, hence
// dotenv (it does not override variables already set, e.g. by dotenv-cli -o).
// process.env rather than env(): `prisma generate` runs in the Docker build
// without DATABASE_URL, and env() would throw there.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
