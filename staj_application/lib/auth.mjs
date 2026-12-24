import crypto from "node:crypto";
import { one, execute } from "./db.mjs";
import { verifyPassword, hashPassword } from "./password.mjs";
import { ensureContracts } from "./contracts.mjs";

export const COOKIE_NAME = "kk_session";
const SECRET = process.env.SESSION_SECRET ?? "devrek-kariyer-koprusu-dev-secret";
const MAX_AGE = 60 * 60 * 24 * 7;
export const ADMIN_EMAIL = "admin@devrek.edu.tr";
export const ADMIN_PASSWORD = "Admin123!";

function sign(value) {
  return crypto.createHmac("sha256", SECRET).update(value).digest("base64url");
}
function serialize(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}
function deserialize(token) {
  const [body, signature] = String(token || "").split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.uid || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

export function parseCookies(req) {
  const header = req.headers.cookie ?? "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    out[key] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function sessionCookie(uid, role) {
  const token = serialize({ uid, role, exp: Date.now() + MAX_AGE * 1000 });
  return `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE}`;
}
export function clearCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export async function ensureAdmin() {
  await ensureContracts();
  const existing = await one("SELECT id FROM users WHERE lower(email) = lower($1)", [ADMIN_EMAIL]);
  if (existing) return existing.id;
  const result = await execute(
    "INSERT INTO users (email, password, role, name) VALUES ($1, $2, 'admin', 'Admin') RETURNING id",
    [ADMIN_EMAIL, hashPassword(ADMIN_PASSWORD)],
  );
  return result.rows[0].id;
}

export async function getSessionUser(req) {
  await ensureAdmin();
  const token = parseCookies(req)[COOKIE_NAME];
  const payload = deserialize(token);
  if (!payload) return null;
  return (await one("SELECT id, email, role, name, email_verified FROM users WHERE id = $1", [payload.uid])) ?? null;
}

export async function login(email, password) {
  await ensureAdmin();
  const row = await one("SELECT id, email, role, name, password FROM users WHERE lower(email) = lower($1)", [
    String(email || "").trim(),
  ]);
  if (!row || !verifyPassword(password, row.password)) return null;
  return row;
}
