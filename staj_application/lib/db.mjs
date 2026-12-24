import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.join(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, "kariyer-koprusu.db");

const database = new DatabaseSync(dbPath);
database.exec("PRAGMA journal_mode = WAL;");
database.exec("PRAGMA busy_timeout = 15000;");
database.exec("PRAGMA foreign_keys = ON;");
database.exec(fs.readFileSync(path.join(process.cwd(), "schema.sql"), "utf8"));

function addMissingColumns(table, columns) {
  const existing = new Set(
    database.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name),
  );
  for (const [name, sql] of columns) {
    if (!existing.has(name)) database.exec(sql);
  }
}

addMissingColumns("users", [
  ["email_verified", "ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1"],
]);
addMissingColumns("applications", [
  ["cv_filename", "ALTER TABLE applications ADD COLUMN cv_filename TEXT"],
  ["cv_path", "ALTER TABLE applications ADD COLUMN cv_path TEXT"],
  ["cover_letter", "ALTER TABLE applications ADD COLUMN cover_letter TEXT NOT NULL DEFAULT ''"],
]);
addMissingColumns("postings", [
  ["apply_start", "ALTER TABLE postings ADD COLUMN apply_start TEXT"],
  ["work_mode", "ALTER TABLE postings ADD COLUMN work_mode TEXT NOT NULL DEFAULT 'ofis'"],
  ["requirements", "ALTER TABLE postings ADD COLUMN requirements TEXT"],
]);

export const db = database;

function toSqlite(sql) {
  return sql.replace(/\$\d+/g, "?").replace(/\bNOW\(\)/gi, "datetime('now')");
}
function norm(values) {
  return values.map((v) => (v === undefined ? null : v));
}

export async function query(sql, values = []) {
  return db.prepare(toSqlite(sql)).all(...norm(values));
}
export async function one(sql, values = []) {
  return db.prepare(toSqlite(sql)).get(...norm(values));
}
export async function execute(sql, values = []) {
  const statement = db.prepare(toSqlite(sql));
  if (/RETURNING\s+id/i.test(sql)) {
    const row = statement.get(...norm(values));
    return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
  }
  const info = statement.run(...norm(values));
  return { rows: [], rowCount: Number(info.changes) };
}
