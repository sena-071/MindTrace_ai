import { neon } from "@neondatabase/serverless";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

async function migrate() {
  if (!process.env.DATABASE_URL) throw new Error();
  const sql = neon(process.env.DATABASE_URL, {
    fetchOptions: { signal: AbortSignal.timeout(30000), cache: "no-store", redirect: "error" },
  });
  const directory = new URL("../migrations/", import.meta.url);
  const files = (await readdir(directory)).filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name)).sort();
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext('mindtrace:history:migrations'))`,
    sql`CREATE SCHEMA IF NOT EXISTS mindtrace`,
    sql`CREATE TABLE IF NOT EXISTS mindtrace.schema_migrations (
      name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz DEFAULT now()
    )`,
  ]);
  for (const name of files) {
    const source = (await readFile(new URL(name, directory), "utf8")).replaceAll("\r\n", "\n");
    const checksum = createHash("sha256").update(source).digest("hex");
    const [existing] = await sql`SELECT checksum FROM mindtrace.schema_migrations WHERE name = ${name}`;
    if (existing) {
      if (existing.checksum !== checksum) {
        console.error("Migration checksum changed:", name);
        process.exitCode = 1;
        return;
      }
      console.log("Already applied", name);
      continue;
    }
    // The unique ledger insert serializes concurrent runs and rolls back with the DDL.
    await sql.transaction([
      sql`INSERT INTO mindtrace.schema_migrations (name, checksum) VALUES (${name}, ${checksum})`,
      sql.query(source),
    ]);
    console.log("Applied", name);
  }
}

migrate().catch(error => {
  const code = /^[0-9A-Z]{5}$/.test(error.code) ? error.code : "unavailable";
  console.error("Migration failed. Check DATABASE_URL and schema/role privileges.", code);
  process.exitCode = 1;
});
