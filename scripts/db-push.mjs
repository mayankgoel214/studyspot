#!/usr/bin/env node
/**
 * Applies the schema and the seed to the Neon database.
 *
 *   DATABASE_OWNER_URL='postgresql://neondb_owner:...@<host>/neondb?sslmode=require' pnpm db:push
 *
 * Needs the database owner's connection string, from Connect in the Neon
 * console. The app itself runs as a role that cannot change tables. Both files
 * are idempotent, so this is safe to re-run.
 */
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_OWNER_URL;
if (!url) {
  console.error("DATABASE_OWNER_URL is not set. Copy it from Connect in the Neon console.");
  process.exit(1);
}

const files = ["db/schema.sql", "db/seed.sql"];
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  for (const file of files) {
    process.stdout.write(`applying ${file} ... `);
    await sql.unsafe(await readFile(file, "utf8"));
    console.log("ok");
  }

  const [counts] = await sql`
    select (select count(*)::int from public.spots) as spots,
           (select count(*)::int from public.rooms) as rooms,
           (select count(*)::int from public.reports) as reports`;
  console.log(`\n${counts.spots} spots, ${counts.rooms} rooms, ${counts.reports} reports.`);
} catch (error) {
  console.error("\nfailed:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
