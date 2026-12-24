export function parseJSON(value, fallback) {
  if (value == null) return fallback;
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return fallback; }
}
export function parseList(value) {
  const parsed = parseJSON(value, []);
  return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
}
export function formatDate(value, opts) {
  if (!value) return "—";
  const date = new Date(String(value).includes("T") ? value : `${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("tr-TR", opts ?? { day: "numeric", month: "long", year: "numeric" });
}
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(String(value).includes("T") ? value : `${String(value).replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export function timeAgo(value) {
  if (!value) return "—";
  const date = new Date(String(value).includes("T") ? value : `${String(value).replace(" ", "T")}Z`);
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} gün önce`;
  return formatDate(value);
}
export function initials(name) {
  return String(name || "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toLocaleUpperCase("tr")).join("");
}
export function todayISO(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}
export function addDaysISO(value, days) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}
export function daysUntil(value) {
  if (!value) return 0;
  return Math.ceil((new Date(`${value}T23:59:59`).getTime() - Date.now()) / 86400000);
}
export function monthLabel(value) {
  return new Date(`${value}-01T12:00:00`).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" });
}
export function pct(part, total) { return total ? Math.round((part / total) * 100) : 0; }
export function average(values) { return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0; }
export function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
