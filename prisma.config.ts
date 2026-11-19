import "dotenv/config";
import { defineConfig } from "prisma/config";

// The Prisma CLI (migrate, seed) prefers the direct (unpooled) connection that
// Neon exposes on Vercel. The app itself uses DATABASE_URL through the pg adapter.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url,
  },
});
