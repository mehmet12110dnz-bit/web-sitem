import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { URL } from "node:url";
import { getSessionUser } from "./lib/auth.mjs";
import { documentHtml, panelShell, alert, esc } from "./lib/views.mjs";
import { getUnreadCount, getApplicationById, getCompanyByUserId, getStudentById, getLandingStats } from "./lib/queries.mjs";
import { landingPage, publicIntroPage, registerPage, loginPage, resetPage, notificationsPage } from "./lib/pages-public.mjs";
import { studentDashboard, studentPostings, studentPostingDetail, studentApplications, studentApplicationEdit, studentDefter, studentProfile } from "./lib/pages-student.mjs";
import { companyDashboard, companyPostings, postingForm, companyApplications, companyApplicationDetail, companyInterns, companyProfile } from "./lib/pages-company.mjs";
import { commissionDashboard, commissionPostings, commissionPlacements, commissionDefter, tsoDashboard, tsoCompanies, tsoReports, adminDashboard, adminUsers, adminUserDetail, adminCompanies, adminPostings, adminApplications, adminContracts, adminAnnouncements } from "./lib/pages-staff.mjs";
import { handlePost } from "./lib/actions.mjs";
import { getPostingWithCompany } from "./lib/queries.mjs";

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC_DIR = path.join(process.cwd(), "public");
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json" };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...headers });
  res.end(body);
}
function json(res, status, data, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(JSON.stringify(data));
}
function redirect(res, location, cookie = null) {
  const headers = { Location: location };
  if (cookie) headers["Set-Cookie"] = cookie;
  res.writeHead(303, headers);
  res.end();
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

async function readBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 20 * 1024 * 1024) throw new Error("Dosya çok büyük (en fazla 20 MB).");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parseForm(body, contentType) {
  const fields = {};
  const files = {};
  const add = (obj, key, value) => {
    if (key in obj) {
      if (Array.isArray(obj[key])) obj[key].push(value);
      else obj[key] = [obj[key], value];
    } else obj[key] = value;
  };
  if (contentType.includes("multipart/form-data")) {
    const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!boundary) return { fields, files };
    const delim = `--${boundary[1] ?? boundary[2]}`;
    const parts = body.toString("latin1").split(delim);
    for (const rawPart of parts) {
      if (rawPart.length < 10 || rawPart.startsWith("--")) continue;
      const part = Buffer.from(rawPart, "latin1");
      let start = part.indexOf(Buffer.from("\r\n\r\n"));
      if (start < 0) continue;
      const head = part.subarray(0, start).toString("utf8");
      const content = part.subarray(start + 4);
      const trimmed = content.length >= 2 && content.subarray(-2).toString() === "\r\n" ? content.subarray(0, -2) : content;
      const name = head.match(/name="([^"]+)"/i)?.[1];
      if (!name) continue;
      const filename = head.match(/filename="([^"]*)"/i)?.[1];
      if (filename) {
        const mime = head.match(/Content-Type:\s*([^\r\n]+)/i)?.[1]?.trim() ?? "application/octet-stream";
        add(files, name, { filename, contentType: mime, buffer: trimmed });
      } else {
        add(fields, name, trimmed.toString("utf8"));
      }
    }
  } else {
    const params = new URLSearchParams(body.toString("utf8"));
    for (const [key, value] of params) add(fields, key, value);
  }
  return { fields, files };
}

async function panelPage(res, user, content, pathname, title) {
  const unread = await getUnreadCount(user.id);
  send(res, 200, documentHtml({ title, body: panelShell(user, unread, content, pathname) }));
}
function requireRole(res, user, role) {
  if (!user) { redirect(res, "/giris"); return true; }
  const home = { student: "/ogrenci", company: "/isletme", commission: "/komisyon", tso: "/tso", admin: "/admin" }[user.role] ?? "/";
  if (role && user.role !== role) { redirect(res, home); return true; }
  return false;
}

async function handleGet(req, res, url) {
  const pathname = decodeURIComponent(url.pathname);
  const params = Object.fromEntries(url.searchParams);
  const user = await getSessionUser(req);

  if (pathname.startsWith("/assets/") || pathname.startsWith("/uploads/")) {
    const rel = pathname.slice(1);
    const base = pathname.startsWith("/assets/") ? PUBLIC_DIR : path.join(process.cwd(), "data");
    const file = path.resolve(base, rel);
    if (!file.startsWith(path.resolve(base))) return send(res, 403, "Forbidden");
    try {
      const data = await fs.readFile(file);
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "public, max-age=3600" });
      return res.end(data);
    } catch { return send(res, 404, "Bulunamadı"); }
  }

  if (pathname === "/sitemap.xml") {
    const base = process.env.SITE_URL ?? `http://localhost:${PORT}`;
    const routes = ["/", "/ogrenciler", "/isletmeler", "/kayit", "/giris", "/sifre-sifirla"];
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((r) => `<url><loc>${base}${r}</loc><changefreq>${r === "/" ? "weekly" : "monthly"}</changefreq></url>`).join("")}</urlset>`;
    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    return res.end(xml);
  }
  if (pathname === "/robots.txt") {
    const base = process.env.SITE_URL ?? `http://localhost:${PORT}`;
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /ogrenci\nDisallow: /isletme\nDisallow: /komisyon\nDisallow: /tso\nDisallow: /bildirimler\nSitemap: ${base}/sitemap.xml\n`);
  }

  if (pathname === "/") {
    const stats = await getLandingStats();
    const home = { student: "/ogrenci", company: "/isletme", commission: "/komisyon", tso: "/tso", admin: "/admin" }[user?.role] ?? "/";
    const headerActions = user
      ? `<a href="${home}" class="btn btn-primary btn-sm">${esc(user.name.split(" ")[0])} · Panelime Dön</a>`
      : `<a href="/kayit" class="btn btn-ghost btn-sm">Kayıt Ol</a><a href="/giris" class="btn btn-primary btn-sm">Portala Giriş</a>`;
    let template = await fs.readFile(path.join(PUBLIC_DIR, "index.html"), "utf8");
    const values = {
      HEADER_ACTIONS: headerActions,
      STATS_COMPANIES: stats.companies,
      STATS_POSTINGS: stats.postings,
      STATS_STUDENTS: stats.students,
      STATS_PLACEMENTS: stats.placements,
      STATS_SATISFACTION: stats.satisfaction,
      STATS_EMPLOYMENT: stats.employmentRate,
    };
    for (const [key, value] of Object.entries(values)) template = template.replaceAll(`{{${key}}}`, String(value));
    return send(res, 200, template);
  }
  if (pathname === "/ogrenciler") return send(res, 200, publicIntroPage(user, "ogrenciler"));
  if (pathname === "/isletmeler") return send(res, 200, publicIntroPage(user, "isletmeler"));
  if (pathname === "/kayit") return send(res, 200, registerPage(user, params));
  if (pathname === "/giris") {
    if (user) return redirect(res, { student: "/ogrenci", company: "/isletme", commission: "/komisyon", tso: "/tso", admin: "/admin" }[user.role] ?? "/");
    return send(res, 200, loginPage(params));
  }
  if (pathname === "/sifre-sifirla") return send(res, 200, resetPage(params));

  if (pathname === "/bildirimler") {
    if (requireRole(res, user, null)) return;
    return panelPage(res, user, await notificationsPage(user, params), pathname, "Bildirimler");
  }

  // CV download
  const cvMatch = pathname.match(/^\/api\/cv\/(\d+)$/);
  if (cvMatch) {
    if (!user) return send(res, 401, "Yetkisiz");
    const application = await getApplicationById(Number(cvMatch[1]));
    if (!application || !application.cv_path) return send(res, 404, "CV bulunamadı");
    let allowed = ["admin", "commission", "tso"].includes(user.role);
    if (user.role === "company") { const c = await getCompanyByUserId(user.id); allowed = c?.id === application.company_id; }
    if (user.role === "student") { const st = await getStudentById(user.id); allowed = st?.id === application.student_id; }
    if (!allowed) return send(res, 403, "Erişim yetkiniz yok");
    const safe = path.basename(application.cv_path);
    try {
      const data = await fs.readFile(path.join(process.cwd(), "data", "uploads", safe));
      const ext = path.extname(safe).toLowerCase();
      const types = { ".pdf": "application/pdf", ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
      const name = application.cv_filename ?? `ozgecmis${ext}`;
      const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
      res.writeHead(200, {
        "Content-Type": types[ext] ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "private, no-store",
      });
      return res.end(data);
    } catch { return send(res, 404, "Dosya bulunamadı"); }
  }

  let m, body, title;
  if (pathname.startsWith("/ogrenci")) {
    if (requireRole(res, user, "student")) return;
    title = "Öğrenci Paneli";
    if (pathname === "/ogrenci") body = await studentDashboard(user, params);
    else if (pathname === "/ogrenci/ilanlar") body = await studentPostings(user, params);
    else if ((m = pathname.match(/^\/ogrenci\/ilanlar\/(\d+)$/))) body = await studentPostingDetail(user, Number(m[1]), params);
    else if (pathname === "/ogrenci/basvurular") body = await studentApplications(user, params);
    else if ((m = pathname.match(/^\/ogrenci\/basvurular\/(\d+)\/duzenle$/))) body = await studentApplicationEdit(user, Number(m[1]), params);
    else if (pathname === "/ogrenci/defter") body = await studentDefter(user, params);
    else if (pathname === "/ogrenci/profil") { title = "Profilim"; body = await studentProfile(user, params); }
    else return send(res, 404, documentHtml({ title: "Bulunamadı", body: alert("Sayfa bulunamadı.", "danger") }));
    return panelPage(res, user, body, pathname, title);
  }

  if (pathname.startsWith("/isletme")) {
    if (requireRole(res, user, "company")) return;
    title = "İşletme Paneli";
    const company = await getCompanyByUserId(user.id);
    if (pathname === "/isletme") body = await companyDashboard(user, params);
    else if (pathname === "/isletme/ilanlar") body = await companyPostings(user, params);
    else if (pathname === "/isletme/ilanlar/yeni") { title = "Yeni İlan"; body = postingForm(company, null, params); }
    else if ((m = pathname.match(/^\/isletme\/ilanlar\/(\d+)$/))) {
      const posting = await getPostingWithCompany(Number(m[1]));
      title = "İlanı Düzenle";
      body = posting && company && posting.company_id === company.id ? postingForm(company, posting, params) : alert("İlan bulunamadı.", "danger");
    }
    else if (pathname === "/isletme/basvurular") body = await companyApplications(user, params);
    else if ((m = pathname.match(/^\/isletme\/basvurular\/(\d+)$/))) { title = "Başvuru Detayı"; body = await companyApplicationDetail(user, Number(m[1]), params); }
    else if (pathname === "/isletme/stajyerler") body = await companyInterns(user, params);
    else if (pathname === "/isletme/profil") { title = "İşletme Profili"; body = await companyProfile(user, params); }
    else return send(res, 404, documentHtml({ title: "Bulunamadı", body: alert("Sayfa bulunamadı.", "danger") }));
    return panelPage(res, user, body, pathname, title);
  }

  if (pathname.startsWith("/komisyon")) {
    if (requireRole(res, user, "commission")) return;
    title = "Staj Komisyonu";
    if (pathname === "/komisyon") body = await commissionDashboard(params);
    else if (pathname === "/komisyon/ilanlar") body = await commissionPostings(params);
    else if (pathname === "/komisyon/yerlesimler") body = await commissionPlacements(params);
    else if (pathname === "/komisyon/defter") body = await commissionDefter(params);
    else return send(res, 404, "Bulunamadı");
    return panelPage(res, user, body, pathname, title);
  }

  if (pathname.startsWith("/tso")) {
    if (requireRole(res, user, "tso")) return;
    title = "Devrek TSO";
    if (pathname === "/tso") body = await tsoDashboard(params);
    else if (pathname === "/tso/isletmeler") body = await tsoCompanies(params);
    else if (pathname === "/tso/raporlar") body = await tsoReports();
    else return send(res, 404, "Bulunamadı");
    return panelPage(res, user, body, pathname, title);
  }

  if (pathname.startsWith("/admin")) {
    if (requireRole(res, user, "admin")) return;
    title = "Yönetim Paneli";
    if (pathname === "/admin") body = await adminDashboard(params);
    else if (pathname === "/admin/users") { title = "Kullanıcılar"; body = await adminUsers(params); }
    else if ((m = pathname.match(/^\/admin\/users\/(\d+)$/))) { title = "Kullanıcı Detayı"; body = await adminUserDetail(m[1], params); }
    else if (pathname === "/admin/companies") { title = "İşletmeler"; body = await adminCompanies(params); }
    else if (pathname === "/admin/postings") { title = "Staj İlanları"; body = await adminPostings(params); }
    else if (pathname === "/admin/applications") { title = "Başvurular"; body = await adminApplications(params); }
    else if (pathname === "/admin/contracts") { title = "Sözleşmeler"; body = await adminContracts(params); }
    else if (pathname === "/admin/announcements") { title = "Duyurular"; body = await adminAnnouncements(params); }
    else return send(res, 404, "Bulunamadı");
    return panelPage(res, user, body, pathname, title);
  }

  return send(res, 404, documentHtml({ title: "Bulunamadı", body: `<div class="center-box">${alert("Sayfa bulunamadı.", "danger")}<a href="/" class="btn btn-primary">Ana sayfa</a></div>` }));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host ?? `localhost:${PORT}`}`);
    if (req.method === "GET" || req.method === "HEAD") return await handleGet(req, res, url);
    if (req.method === "POST") {
      const body = await readBody(req);
      const { fields, files } = parseForm(body, req.headers["content-type"] ?? "");
      const user = await getSessionUser(req);
      const result = await handlePost(url.pathname, fields, files, user, req);
      return redirect(res, result.location, result.cookie);
    }
    return send(res, 405, "Method Not Allowed");
  } catch (error) {
    if (error?.redirect) return redirect(res, error.redirect.location, error.redirect.cookie);
    console.error(error);
    return send(res, 500, documentHtml({ title: "Hata", body: `<div class="center-box">${alert("Bir hata oluştu: " + esc(error?.message ?? "Bilinmeyen hata"), "danger")}<a href="/" class="btn btn-primary">Ana sayfa</a></div>` }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Kariyer Köprüsü sunucusu ${PORT} portunda çalışıyor.`);
});
