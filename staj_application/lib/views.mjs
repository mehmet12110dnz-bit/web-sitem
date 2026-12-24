import { icon } from "./icons.mjs";
import { ROL_ETIKET, ROL_YOL, BASVURU_DURUM, ILAN_DURUM, YERLESIM_DURUM, ISLETME_DURUM, RAPOR_DURUM, WORK_MODES } from "./constants.mjs";
import { formatDate, formatDateTime, timeAgo, initials, daysUntil } from "./utils.mjs";
export { icon, formatDate, formatDateTime, timeAgo, initials };

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}
export const e = esc;

export function documentHtml({ title, description, body, user = null }) {
  const fullTitle = title ? `${esc(title)} | Kariyer Köprüsü` : "Kariyer Köprüsü | Devrek MYO × Devrek TSO";
  const desc = description ?? "Devrek MYO öğrencileri ile Devrek TSO üyesi işletmeleri buluşturan dijital staj ve iş yeri eğitimi eşleştirme platformu.";
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${fullTitle}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="tr_TR">
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:site_name" content="Kariyer Köprüsü">
  <link rel="stylesheet" href="/assets/style.css">
</head>
<body>${body}</body>
</html>`;
}

export function publicHeader(user, active = "") {
  const nav = `<nav class="site-nav">
    <a href="/ogrenciler"${active === "ogrenciler" ? ' class="active"' : ""}>Öğrenciler</a>
    <a href="/isletmeler"${active === "isletmeler" ? ' class="active"' : ""}>İşletmeler</a>
    <a href="/#nasil">Nasıl Çalışır</a>
    <a href="/#moduller">Modüller</a>
  </nav>`;
  const actions = user
    ? `<a href="${ROL_YOL[user.role] ?? "/"}" class="btn btn-primary btn-sm">${esc(user.name.split(" ")[0])} · Panelime Dön</a>`
    : `<a href="/kayit" class="btn btn-ghost btn-sm">Kayıt Ol</a><a href="/giris" class="btn btn-primary btn-sm">Portala Giriş</a>`;
  return `<header class="site-header"><div class="site-header-inner">
    <a href="/" class="site-brand">${logo(40)}<span><strong>Kariyer Köprüsü</strong><small>Devrek MYO × Devrek TSO Dijital Staj Platformu</small></span></a>
    ${nav}<div class="site-actions">${actions}</div>
  </div></header>`;
}

export function publicFooter() {
  return `<footer class="site-footer"><div class="site-footer-inner">
    <div class="footer-brand">${logo(36)}<div><strong>Kariyer Köprüsü</strong><p>Zonguldak Bülent Ecevit Üniversitesi Devrek MYO & Devrek Ticaret ve Sanayi Odası</p></div></div>
    <div class="footer-links"><span>Prototip Sürümü · 2026</span><a href="/ogrenciler">Öğrenciler</a><a href="/isletmeler">İşletmeler</a><a href="/giris">Giriş</a><a href="/kayit">Kayıt</a></div>
  </div><p class="footer-note">Bu platform bir üniversite-sanayi iş birliği projesidir. Kişisel veriler 6698 sayılı KVKK kapsamında işlenir.</p></footer>`;
}

export function logo(size = 40) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="13" fill="#0f766e"/>
    <path d="M10 30.5 24 14l14 16.5" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M15 30.5h18" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="24" cy="14" r="3" fill="#fbbf24"/>
  </svg>`;
}

const NAVS = {
  student: [
    { title: "Kariyer", items: [
      { href: "/ogrenci", label: "Panel", icon: "home" },
      { href: "/ogrenci/ilanlar", label: "Staj İlanları", icon: "briefcase" },
      { href: "/ogrenci/basvurular", label: "Başvurularım", icon: "send" },
      { href: "/ogrenci/defter", label: "Staj Defteri", icon: "book" },
    ]},
    { title: "Hesap", items: [
      { href: "/ogrenci/profil", label: "Profilim", icon: "user" },
      { href: "/bildirimler", label: "Bildirimler", icon: "bell" },
    ]},
  ],
  company: [
    { title: "İşletme Paneli", items: [
      { href: "/isletme", label: "Panel", icon: "home" },
      { href: "/isletme/ilanlar", label: "İlanlarım", icon: "briefcase" },
      { href: "/isletme/basvurular", label: "Başvurular", icon: "users" },
      { href: "/isletme/stajyerler", label: "Stajyerler", icon: "book" },
    ]},
    { title: "Hesap", items: [
      { href: "/isletme/profil", label: "İşletme Profili", icon: "building" },
      { href: "/bildirimler", label: "Bildirimler", icon: "bell" },
    ]},
  ],
  commission: [
    { title: "Staj Komisyonu", items: [
      { href: "/komisyon", label: "Panel", icon: "home" },
      { href: "/komisyon/ilanlar", label: "İlan Onayları", icon: "shield" },
      { href: "/komisyon/yerlesimler", label: "Yerleştirmeler", icon: "clipboard" },
      { href: "/komisyon/defter", label: "Staj Defteri", icon: "book" },
    ]},
    { title: "Hesap", items: [{ href: "/bildirimler", label: "Bildirimler", icon: "bell" }] },
  ],
  tso: [
    { title: "Devrek TSO", items: [
      { href: "/tso", label: "Panel", icon: "home" },
      { href: "/tso/isletmeler", label: "İşletmeler", icon: "building" },
      { href: "/tso/raporlar", label: "Raporlar", icon: "chart" },
    ]},
    { title: "Hesap", items: [{ href: "/bildirimler", label: "Bildirimler", icon: "bell" }] },
  ],
  admin: [
    { title: "Yönetim", items: [
      { href: "/admin", label: "Genel Bakış", icon: "home" },
      { href: "/admin/users", label: "Kullanıcılar", icon: "users" },
      { href: "/admin/companies", label: "İşletmeler", icon: "building" },
      { href: "/admin/postings", label: "Staj İlanları", icon: "briefcase" },
      { href: "/admin/applications", label: "Başvurular", icon: "send" },
      { href: "/admin/contracts", label: "Sözleşmeler", icon: "file" },
      { href: "/admin/announcements", label: "Duyurular", icon: "bell" },
    ]},
    { title: "Hesap", items: [{ href: "/bildirimler", label: "Bildirimler", icon: "bell" }] },
  ],
};

export function panelShell(user, unread, content, path) {
  const groups = NAVS[user.role] ?? NAVS.student;
  const nav = groups.map((g) => `<div class="side-group"><div class="side-title">${esc(g.title)}</div>${g.items.map((item) => {
    const active = item.href === "/bildirimler" ? path === item.href : (path === item.href || path.startsWith(item.href + "/"));
    return `<a href="${item.href}" class="side-link${active ? " active" : ""}">${icon(item.icon, 18)}<span>${esc(item.label)}</span>${item.href === "/bildirimler" && unread > 0 ? `<span class="side-badge">${unread}</span>` : ""}</a>`;
  }).join("")}</div>`).join("");
  const roleIcon = user.role === "student" ? "graduation" : user.role === "company" ? "building" : user.role === "admin" ? "shield" : "layers";
  return `<div class="app">
    <aside class="sidebar">
      <a href="/" class="side-brand">${logo(38)}<span><strong>Kariyer Köprüsü</strong><small>Devrek MYO - Devrek TSO</small></span></a>
      <nav class="side-groups" aria-label="Ana menü">${nav}</nav>
      <div class="side-user">
        <span class="avatar">${esc(initials(user.name))}</span>
        <div class="side-user-info"><strong>${esc(user.name)}</strong><span>${esc(ROL_ETIKET[user.role] ?? user.role)}</span></div>
        <form method="post" action="/cikis"><button class="icon-btn side-logout" type="submit" title="Çıkış yap" aria-label="Çıkış yap">${icon("logout", 18)}</button></form>
      </div>
    </aside>
    <div class="app-main">
      <header class="topbar">
        <div class="topbar-role">${icon(roleIcon, 16)}<span>${esc(ROL_ETIKET[user.role] ?? user.role)} Portalı</span></div>
        <div class="topbar-actions">
          <a href="/bildirimler" class="icon-btn notif-btn" aria-label="Bildirimler">${icon("bell", 19)}${unread > 0 ? `<span class="notif-dot">${unread}</span>` : ""}</a>
          <div class="topbar-user"><span class="avatar">${esc(initials(user.name))}</span><div><strong>${esc(user.name)}</strong><span>${esc(user.email)}</span></div></div>
        </div>
      </header>
      <main class="app-content">${content}</main>
      <footer class="app-footer"><span>Kariyer Köprüsü - BEUN Devrek MYO & Devrek TSO Dijital Staj Platformu</span><span class="dot-sep">•</span><span>2026-2027</span></footer>
    </div>
  </div>`;
}

export function badge(children, tone = "muted", dot = false) {
  return `<span class="badge badge-${tone}">${dot ? '<span class="badge-dot"></span>' : ""}${children}</span>`;
}
export function statusBadge(kind, status) {
  const map = kind === "application" ? BASVURU_DURUM : kind === "posting" ? ILAN_DURUM : kind === "placement" ? YERLESIM_DURUM : kind === "report" ? RAPOR_DURUM : ISLETME_DURUM;
  const info = map[status] ?? { label: status, tone: "muted" };
  return badge(esc(info.label), info.tone, true);
}
export function alert(message, tone = "info", title = "") {
  return `<div class="alert alert-${tone}">${icon(tone === "success" ? "checkCircle" : tone === "danger" || tone === "warning" ? "alert" : "info", 19)}<div>${title ? `<strong>${esc(title)}</strong>` : ""}<div>${message}</div></div></div>`;
}
export function flash(params = {}) {
  const out = [];
  if (params.ok) out.push(alert(esc(params.ok), "success"));
  if (params.err) out.push(alert(esc(params.err), "danger"));
  return out.join("");
}
export function pageHeader({ eyebrow, title, description, actions = "" }) {
  return `<header class="page-head"><div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}<h1>${esc(title)}</h1>${description ? `<p class="page-desc">${esc(description)}</p>` : ""}</div>${actions ? `<div class="page-actions">${actions}</div>` : ""}</header>`;
}
export function statCard(label, value, hint = "", iconName = "chart", tone = "stat-teal") {
  return `<div class="stat-card ${tone}"><div class="stat-head"><span class="stat-label">${esc(label)}</span><span class="stat-icon">${icon(iconName, 18)}</span></div><div class="stat-value">${esc(value)}</div><div class="stat-hint">${esc(hint)}</div></div>`;
}
export function sectionCard(title, body, subtitle = "", actions = "") {
  return `<section class="card"><div class="card-head"><div><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>${actions}</div><div class="card-body">${body}</div></section>`;
}
export function emptyState(iconName, title, description, action = "") {
  return `<div class="empty-state">${icon(iconName, 28)}<h3>${esc(title)}</h3><p>${esc(description)}</p>${action}</div>`;
}
export function field({ label, name, id, type = "text", required = false, hint = "", value = "", placeholder = "", options = null, rows = 0, accept = "", extra = "" }) {
  const req = required ? " required" : "";
  const idAttr = id ?? name;
  let control;
  if (options) {
    control = `<select id="${esc(idAttr)}" name="${esc(name)}"${req} ${extra}>${options.map((o) => {
      const val = typeof o === "object" ? o.value : o;
      const lbl = typeof o === "object" ? o.label : o;
      return `<option value="${esc(val)}"${String(val) === String(value) ? " selected" : ""}>${esc(lbl)}</option>`;
    }).join("")}</select>`;
  } else if (rows) {
    control = `<textarea id="${esc(idAttr)}" name="${esc(name)}" rows="${rows}" placeholder="${esc(placeholder)}"${req} ${extra}>${esc(value)}</textarea>`;
  } else {
    control = `<input id="${esc(idAttr)}" name="${esc(name)}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}"${accept ? ` accept="${esc(accept)}"` : ""}${req} ${extra}>`;
  }
  return `<div class="field"><label for="${esc(idAttr)}">${esc(label)}${required ? " *" : ""}</label>${control}${hint ? `<small>${esc(hint)}</small>` : ""}</div>`;
}
export function formButton(label, kind = "primary", iconName = "check") {
  return `<button type="submit" class="btn btn-${kind}">${icon(iconName, 16)} ${esc(label)}</button>`;
}
export function companyMark(name, color = "#0f766e", size = 44) {
  return `<span class="company-mark" style="width:${size}px;height:${size}px;background:${esc(color || "#0f766e")}">${esc(initials(name))}</span>`;
}
export function scoreRing(score, size = 64) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(100, Math.max(0, score)) / 100);
  return `<div class="score-ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#e6eef0" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#0f766e" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><strong>${Math.round(score)}</strong></div>`;
}
export function quotaMeter(quota, accepted) {
  const pct = quota ? Math.min(100, Math.round((accepted / quota) * 100)) : 0;
  return `<div class="quota"><div class="quota-label">${accepted}/${quota} kontenjan</div><div class="quota-dots">${Array.from({ length: Math.min(quota, 10) }, (_, i) => `<span class="dot${i < accepted ? " filled" : ""}"></span>`).join("")}</div></div>`;
}
export function jobCard(posting, { applied = false, compact = false, href = null } = {}) {
  const link = href ?? `/ogrenci/ilanlar/${posting.id}`;
  const left = posting.deadline ? daysUntil(posting.deadline) : 0;
  const today = new Date().toISOString().slice(0, 10);
  const closed = posting.deadline && posting.deadline < today;
  const notStarted = posting.apply_start && posting.apply_start > today;
  let cta = `<a href="${link}" class="btn btn-primary btn-sm">${icon("send", 14)} İncele ve Başvur</a>`;
  if (applied) cta = `<span class="badge badge-success">${icon("check", 13)} Başvuruldu</span>`;
  else if (closed) cta = `<span class="badge badge-danger">Başvurular kapandı</span>`;
  else if (notStarted) cta = `<span class="badge badge-muted">Başvuru ${formatDate(posting.apply_start)} tarihinde açılır</span>`;
  return `<article class="job-card">
    <div class="job-head">${companyMark(posting.company_name, posting.company_logo)}
      <div class="job-title"><h3><a href="${link}">${esc(posting.title)}</a></h3><p>${esc(posting.company_name)} · ${esc(posting.company_district)}</p></div>
      ${posting.match ? `<div class="job-match">${scoreRing(posting.match.score, 52)}<small>${esc(posting.match.level)}</small></div>` : ""}
    </div>
    ${compact ? "" : `<p class="job-desc">${esc(posting.description)}</p>`}
    <div class="job-meta">
      <span class="chip chip-brand">${icon("graduation", 12)} ${esc(posting.department)}</span>
      <span class="chip">${icon("calendar", 12)} ${esc(posting.period)}</span>
      ${posting.work_mode ? `<span class="chip chip-amber">${icon("briefcase", 12)} ${esc(WORK_MODES[posting.work_mode] ?? posting.work_mode)}</span>` : ""}
      ${posting.skills.slice(0, compact ? 2 : 3).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}
      ${posting.skills.length > 3 && !compact ? `<span class="chip">+${posting.skills.length - 3}</span>` : ""}
    </div>
    <div class="job-foot">
      <span class="deadline">${icon("clock", 13)} ${left > 0 && !closed ? `Son başvuru: ${formatDate(posting.deadline)}` : "Başvuru süresi doldu"}</span>
      ${typeof posting.accepted === "number" ? quotaMeter(posting.quota, posting.accepted) : badge(`${posting.quota} kontenjan`)}
    </div>
    <div class="job-card-cta">${cta}</div>
  </article>`;
}
export function notificationItem(n) {
  return `<div class="list-item"><span class="notif-icon">${icon(n.title.startsWith("Duyuru") ? "bell" : "info", 17)}</span>
    <div class="list-main"><strong>${esc(n.title)}</strong><span>${esc(n.message)}</span><small>${timeAgo(n.created_at)}</small></div>
    ${n.link ? `<a href="${esc(n.link)}" class="btn btn-ghost btn-xs">Aç</a>` : ""}
  </div>`;
}
