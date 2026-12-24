import { documentHtml, esc, icon, alert, flash, pageHeader, statCard, sectionCard, emptyState, field, badge, statusBadge, companyMark, formButton } from "./views.mjs";
import { ROL_ETIKET, WORK_MODES } from "./constants.mjs";
import { CONTRACTS } from "./contracts.mjs";
import { query, one } from "./db.mjs";
import { getCommissionStats, getPendingPostings, getAllPostings, getPlacements, getReportQueue, getAllReports, getTsoStats, getCompanies } from "./queries.mjs";
import { formatDate, formatDateTime, todayISO } from "./utils.mjs";

const box = (title, body, subtitle = "", actions = "") => sectionCard(title, body, subtitle, actions);

/* ===================== COMMISSION ===================== */
export async function commissionDashboard(params) {
  const s = await getCommissionStats();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Staj Komisyonu", title: "Komisyon paneli", description: "İlan onayları, yerleştirme kararları, SGK takibi ve staj defteri incelemesi." })}
    ${flash(params)}
    <div class="grid-4">
      ${statCard("Bekleyen İlan", s.pendingPostings, "Akademik onay", "briefcase", "stat-amber")}
      ${statCard("Bekleyen Yerleştirme", s.pendingPlacements, "Komisyon kararı", "clipboard", "stat-blue")}
      ${statCard("SGK Bekleyen", s.pendingSgk, "Onaylı yerleştirme", "shield", "stat-teal")}
      ${statCard("Bekleyen Rapor", s.pendingReports, "Haftalık defter", "book", "stat-green")}
    </div>
    <div class="grid-2">
      <a href="/komisyon/ilanlar" class="admin-link">${icon("briefcase", 20)}<span>İlan Onayları</span>${icon("chevron", 16)}</a>
      <a href="/komisyon/yerlesimler" class="admin-link">${icon("clipboard", 20)}<span>Yerleştirmeler</span>${icon("chevron", 16)}</a>
      <a href="/komisyon/defter" class="admin-link">${icon("book", 20)}<span>Staj Defteri</span>${icon("chevron", 16)}</a>
    </div>
  </div>`;
}

export async function commissionPostings(params) {
  const postings = await getAllPostings();
  const pending = postings.filter((p) => p.status === "onay_bekliyor");
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Akademik Değerlendirme", title: "İlan onayları", description: `${pending.length} ilan onay bekliyor.` })}
    ${flash(params)}
    ${postings.length ? `<div class="stack-sm">${postings.map((p) => `<div class="report-item">
      <div class="report-head"><div><h4>${esc(p.title)}</h4><p>${esc(p.company_name)} · ${esc(p.department)} · ${esc(WORK_MODES[p.work_mode] ?? p.work_mode)} · ${esc(p.period)}</p></div>${statusBadge("posting", p.status)}</div>
      <p class="report-body">${esc(p.description)}</p>
      ${p.requirements ? `<div class="report-note"><strong>Aranan nitelikler</strong>${esc(p.requirements)}</div>` : ""}
      <div class="ribbon" style="margin-top:12px"><span><strong>Kontenjan:</strong> ${p.quota}</span><span><strong>Başvuru:</strong> ${p.apply_start ? formatDate(p.apply_start) + " – " : ""}${formatDate(p.deadline)}</span></div>
      ${p.status === "onay_bekliyor" ? `<div class="form-grid" style="margin-top:14px">
        <form method="post" action="/komisyon/ilanlar/onayla" class="inline-form"><input type="hidden" name="posting_id" value="${p.id}"><button class="btn btn-primary btn-sm">${icon("check", 15)} Onayla ve Yayınla</button></form>
        <form method="post" action="/komisyon/ilanlar/reddet" class="inline-form"><input type="hidden" name="posting_id" value="${p.id}">${field({ label: "Gerekçe", name: "note", required: true, placeholder: "Red gerekçesi" })}<button class="btn btn-danger btn-sm">Reddet</button></form>
      </div>` : ""}
      ${p.commission_note ? `<div class="small muted" style="margin-top:8px">Komisyon notu: ${esc(p.commission_note)}</div>` : ""}
    </div>`).join("")}</div>` : emptyState("briefcase", "İlan bulunmuyor", "İşletmeler onaya gönderdiğinde burada görünecek.")}
  </div>`;
}

export async function commissionPlacements(params) {
  const placements = await getPlacements();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yerleştirme ve SGK", title: "Yerleştirmeler", description: "Başvuruları onaylayın, SGK işe giriş bilgilerini ve staj kapanışını yönetin." })}
    ${flash(params)}
    ${placements.length ? `<div class="stack-sm">${placements.map((p) => `<div class="report-item">
      <div class="report-head"><div><h4>${esc(p.student_name)} · ${esc(p.posting_title)}</h4><p>${esc(p.company_name)} · ${esc(p.student_program)}</p></div>${statusBadge("placement", p.status)}</div>
      <div class="ribbon" style="margin-top:10px"><span><strong>Form No:</strong> ${esc(p.form_no ?? "—")}</span><span><strong>SGK:</strong> ${esc(p.sgk_ref ?? "Bekliyor")}</span><span><strong>Tarih:</strong> ${formatDate(p.start_date)} — ${formatDate(p.end_date)}</span></div>
      ${p.status === "komisyon_bekliyor" ? `<form method="post" action="/komisyon/yerlesimler/onayla" class="form-grid" style="margin-top:12px">
        <input type="hidden" name="placement_id" value="${p.id}">
        ${field({ label: "Danışman", name: "advisor", required: true, placeholder: "Öğretim elemanı adı" })}
        ${field({ label: "Başlangıç", name: "start_date", type: "date", required: true, value: todayISO() })}
        ${field({ label: "Bitiş", name: "end_date", type: "date", required: true, value: todayISO(30) })}
        <div style="align-self:end"><button class="btn btn-primary btn-sm">${icon("check", 15)} Onayla</button></div>
      </form>` : ""}
      ${p.status === "onaylandi" ? `<form method="post" action="/komisyon/yerlesimler/sgk" class="form-grid" style="margin-top:12px">
        <input type="hidden" name="placement_id" value="${p.id}">
        ${field({ label: "SGK referansı", name: "sgk_ref", required: true, placeholder: "İşe giriş bildirge no" })}
        <div style="align-self:end"><button class="btn btn-primary btn-sm">${icon("check", 15)} SGK Tamamlandı</button></div>
      </form>` : ""}
      ${p.status === "sgk_tamam" ? `<form method="post" action="/komisyon/yerlesimler/tamamla" class="inline-form" style="margin-top:12px"><input type="hidden" name="placement_id" value="${p.id}"><button class="btn btn-outline btn-sm">${icon("checkCircle", 15)} Stajı Tamamla</button></form>` : ""}
    </div>`).join("")}</div>` : emptyState("clipboard", "Yerleştirme yok", "Onaylanan başvurular burada görünür.")}
  </div>`;
}

export async function commissionDefter(params) {
  const [queue, all] = await Promise.all([getReportQueue(), getAllReports()]);
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Danışman Onayı", title: "Dijital staj defteri", description: "Haftalık raporları inceleyin, onaylayın veya revizyon isteyin." })}
    ${flash(params)}
    ${queue.length ? box("İnceleme bekleyen raporlar", `<div class="stack-sm">${queue.map((r) => `<div class="report-item"><div class="report-head"><div><h4>${r.week_no}. Hafta · ${esc(r.title)}</h4><p>${esc(r.student_name)} · ${esc(r.company_name)} · ${esc(r.student_program)}</p></div>${statusBadge("report", r.status)}</div><p class="report-body">${esc(r.content)}</p>
      <form method="post" action="/komisyon/defter/karar" class="form-grid" style="margin-top:12px"><input type="hidden" name="report_id" value="${r.id}">
        ${field({ label: "Karar", name: "decision", type: "select", required: true, options: [{ value: "onaylandi", label: "Onayla" }, { value: "revizyon", label: "Revizyon iste" }] })}
        ${field({ label: "Danışman notu", name: "note", placeholder: "İsteğe bağlı not" })}
        <div style="align-self:end"><button class="btn btn-primary btn-sm">Kaydet</button></div>
      </form></div>`).join("")}</div>`, `${queue.length} rapor`) : alert("İnceleme bekleyen rapor yok.", "info")}
    ${box("Tüm raporlar", `<div class="list">${all.map((r) => `<div class="list-item"><div class="list-main"><strong>${r.week_no}. Hafta · ${esc(r.title)}</strong><span>${esc(r.student_name)} · ${esc(r.company_name)} · ${formatDate(r.created_at)}</span></div>${statusBadge("report", r.status)}</div>`).join("")}</div>`)}
  </div>`;
}

/* ===================== TSO ===================== */
export async function tsoDashboard(params) {
  const s = await getTsoStats();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Devrek TSO", title: "Oda yönetim paneli", description: "Üye işletme sicil doğrulaması ve bölgesel staj raporları." })}
    ${flash(params)}
    <div class="grid-4">
      ${statCard("Bekleyen Sicil", s.pendingCompanies, "Doğrulama bekliyor", "building", "stat-amber")}
      ${statCard("Onaylı İşletme", s.approvedCompanies, "TSO üyesi", "shield", "stat-green")}
      ${statCard("Staj Yerleştirmesi", s.totalPlacements, "SGK / tamamlanan", "clipboard", "stat-blue")}
      ${statCard("Memnuniyet", `%${s.satisfaction}`, "İşletme değerlendirmesi", "star", "stat-teal")}
    </div>
    <div class="grid-2"><a href="/tso/isletmeler" class="admin-link">${icon("building", 20)}<span>İşletmeler</span>${icon("chevron", 16)}</a><a href="/tso/raporlar" class="admin-link">${icon("chart", 20)}<span>Raporlar</span>${icon("chevron", 16)}</a></div>
  </div>`;
}

export async function tsoCompanies(params) {
  const companies = await getCompanies();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Üye Sicili", title: "İşletmeler", description: "Kayıt başvurularını TSO üye siciline göre onaylayın veya reddedin." })}
    ${flash(params)}
    ${box("İşletme listesi", `<div class="table-wrap"><table class="table"><thead><tr><th>İşletme</th><th>Sicil No</th><th>Sektör</th><th>Adres</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
      ${companies.map((c) => `<tr><td data-label="İşletme"><strong>${esc(c.name)}</strong><div class="cell-sub">${esc(c.contact_name)}</div></td><td data-label="Sicil No">${esc(c.registry_no)}</td><td data-label="Sektör">${esc(c.sector)}</td><td data-label="Adres">${esc(c.address ?? "—")}</td><td data-label="Durum">${statusBadge("company", c.verified)}</td>
        <td><div class="table-actions"><form method="post" action="/tso/isletmeler/karar" class="inline-form"><input type="hidden" name="company_id" value="${c.id}">
          <select name="decision"><option value="onaylandi">Onayla</option><option value="reddedildi">Reddet</option></select>
          ${field({ label: "Gerekçe (ret)", name: "reason", placeholder: "Ret gerekçesi" })}
          <button class="btn btn-primary btn-xs">Kaydet</button></form></div></td></tr>`).join("")}
    </tbody></table></div>`)}
  </div>`;
}

export async function tsoReports() {
  const s = await getTsoStats();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Raporlama", title: "Bölgesel staj raporları", description: `Güncel tarih: ${formatDate(new Date().toISOString())}` })}
    <div class="grid-4">
      ${statCard("İstihdam Oranı", `%${s.employmentRate}`, "Tamamlanan staj", "award", "stat-green")}
      ${statCard("Başvuru Dönüşümü", `%${s.applicationConversion}`, "Kabul / başvuru", "send", "stat-blue")}
      ${statCard("Memnuniyet", `%${s.satisfaction}`, "İşletme puanı", "star", "stat-amber")}
      ${statCard("Yerleştirme", s.totalPlacements, "SGK / tamamlanan", "briefcase", "stat-teal")}
    </div>
    ${box("Program bazlı yerleştirme", `<div class="table-wrap"><table class="table"><thead><tr><th>Program</th><th>Öğrenci</th><th>Yerleşen</th><th>Oran</th></tr></thead><tbody>${s.programPlacement.map((r) => `<tr><td>${esc(r.program)}</td><td>${r.total}</td><td>${r.placed}</td><td>%${r.rate}</td></tr>`).join("")}</tbody></table></div>`)}
    ${box("Sektör dağılımı", `<div class="table-wrap"><table class="table"><thead><tr><th>Sektör</th><th>Yerleştirme</th></tr></thead><tbody>${s.sectors.map((r) => `<tr><td>${esc(r.sector)}</td><td>${r.total}</td></tr>`).join("")}</tbody></table></div>`)}
    ${box("En çok başvuru alan işletmeler", `<div class="list">${s.topCompanies.map((c) => `<div class="list-item"><div class="list-main"><strong>${esc(c.name)}</strong><span>${esc(c.sector)}</span></div><span class="small muted">${c.applications} başvuru · ${c.placements} yerleştirme</span></div>`).join("")}</div>`)}
  </div>`;
}

/* ===================== ADMIN ===================== */
export async function adminDashboard(params) {
  const [users, companies, postings, applications, placements, contracts] = await Promise.all([
    query("SELECT COUNT(*) AS c FROM users"), query("SELECT COUNT(*) AS c FROM companies"),
    query("SELECT COUNT(*) AS c FROM postings"), query("SELECT COUNT(*) AS c FROM applications"),
    query("SELECT COUNT(*) AS c FROM placements"), query("SELECT version, title FROM contracts ORDER BY version"),
  ]);
  const links = [
    ["/admin/users", "Kullanıcılar", "users"], ["/admin/companies", "İşletmeler", "building"],
    ["/admin/postings", "Staj İlanları", "briefcase"], ["/admin/applications", "Başvurular", "send"],
    ["/admin/contracts", "Sözleşmeler", "file"], ["/admin/announcements", "Duyurular", "bell"],
  ];
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Sistem yönetimi", title: "Yönetim paneline hoş geldiniz", description: "Kullanıcıları, işletmeleri, ilanları, başvuruları, sözleşmeleri ve duyuruları buradan yönetin." })}
    ${flash(params)}
    <div class="grid-4">
      ${statCard("Kullanıcı", users[0]?.c ?? 0, "Kayıtlı hesap", "users", "stat-blue")}
      ${statCard("İşletme", companies[0]?.c ?? 0, "Kayıtlı firma", "building", "stat-teal")}
      ${statCard("Staj İlanı", postings[0]?.c ?? 0, "Tüm durumlar", "briefcase", "stat-green")}
      ${statCard("Başvuru", applications[0]?.c ?? 0, "CV ile başvuru", "send", "stat-amber")}
      ${statCard("Yerleştirme", placements[0]?.c ?? 0, "Komisyon/SGK", "clipboard", "stat-slate")}
    </div>
    ${box("Yönetim alanları", `<div class="grid-3">${links.map(([href, label, ic]) => `<a href="${href}" class="admin-link">${icon(ic, 20)}<span>${esc(label)}</span>${icon("chevron", 16)}</a>`).join("")}</div>`)}
    ${box("Aktif sözleşme metinleri", `<div class="row">${contracts.map((c) => badge(esc(c.title), "success")).join("")}</div>`)}
  </div>`;
}

export async function adminUsers(params) {
  const users = await query("SELECT id, name, email, role, created_at FROM users ORDER BY id");
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "Kullanıcılar", description: `${users.length} kayıtlı kullanıcı. Adına tıklayarak kayıt detaylarını, iletişim ve adres bilgilerini görebilirsiniz.` })}
    ${flash(params)}
    ${box("Kullanıcı listesi", `<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Ad</th><th>E-posta</th><th>Rol</th><th>Kayıt</th><th>İşlem</th></tr></thead><tbody>
      ${users.map((u) => `<tr><td data-label="ID">#${u.id}</td><td data-label="Ad"><a href="/admin/users/${u.id}" class="link-strong"><strong>${esc(u.name)}</strong></a></td><td data-label="E-posta">${esc(u.email)}</td><td data-label="Rol">${badge(esc(u.role), "info")}</td><td data-label="Kayıt">${formatDate(u.created_at)}</td>
      <td><div class="table-actions"><a href="/admin/users/${u.id}" class="btn btn-primary btn-xs">Detay</a>
        <form method="post" action="/admin/users/rol"><input type="hidden" name="id" value="${u.id}"><select name="role">${["student", "company", "commission", "tso", "admin"].map((r) => `<option value="${r}"${u.role === r ? " selected" : ""}>${r}</option>`).join("")}</select><button class="btn btn-outline btn-xs">Rolü kaydet</button></form>
        <form method="post" action="/admin/users/sil"><input type="hidden" name="id" value="${u.id}"><button class="btn btn-danger btn-xs">Sil</button></form>
      </div></td></tr>`).join("")}
    </tbody></table></div>`)}
  </div>`;
}

export async function adminUserDetail(id, params) {
  const user = await one("SELECT id, name, email, role, email_verified, created_at FROM users WHERE id = $1", [Number(id)]);
  if (!user) return alert("Kullanıcı bulunamadı.", "danger");
  const [student, company, acceptances, notifications] = await Promise.all([
    one("SELECT * FROM students WHERE user_id = $1", [user.id]),
    one("SELECT * FROM companies WHERE user_id = $1", [user.id]),
    query("SELECT c.title, ca.accepted_at, ca.ip_address FROM contract_acceptances ca JOIN contracts c ON c.id = ca.contract_id WHERE ca.user_id = $1 ORDER BY ca.id", [user.id]),
    one("SELECT COUNT(*) AS c FROM notifications WHERE user_id = $1", [user.id]),
  ]);
  return `<div class="section-gap">
    <a href="/admin/users" class="back-link">${icon("arrow", 15, "back-arrow")} Kullanıcılara dön</a>
    ${pageHeader({ eyebrow: `Yönetim · ${esc(ROL_ETIKET[user.role] ?? user.role)}`, title: esc(user.name), description: `#${user.id} · Kayıt: ${formatDate(user.created_at)}`, actions: badge(esc(user.email), "info") })}
    ${flash(params)}
    ${box("Hesap ve iletişim bilgileri", `<dl class="info-grid">
      <div><dt>Ad soyad</dt><dd>${esc(user.name)}</dd></div><div><dt>E-posta</dt><dd>${esc(user.email)}</dd></div>
      <div><dt>Rol</dt><dd>${esc(ROL_ETIKET[user.role] ?? user.role)}</dd></div>
      <div><dt>Telefon</dt><dd>${esc(student?.phone ?? company?.phone ?? "Belirtilmedi")}</dd></div>
      <div><dt>Adres</dt><dd>${esc(company?.address ?? "Belirtilmedi")}</dd></div>
      <div><dt>Bildirim sayısı</dt><dd>${notifications?.c ?? 0}</dd></div>
    </dl>`)}
    ${student ? box("Öğrenci profili", `<dl class="info-grid">
      <div><dt>Öğrenci no</dt><dd>${esc(student.student_no)}</dd></div><div><dt>Program</dt><dd>${esc(student.program)}</dd></div>
      <div><dt>Sınıf</dt><dd>${student.class_year}. Sınıf</dd></div><div><dt>GPA</dt><dd>${Number(student.gpa).toFixed(2)}</dd></div>
      <div><dt>Profil doluluğu</dt><dd>%${student.profile_completion}</dd></div><div><dt>KVKK onayı</dt><dd>${student.kvkk_consent ? "Verildi" : "Verilmedi"}</dd></div>
    </dl>${student.about ? `<div class="report-note" style="margin-top:12px"><strong>Hakkında</strong>${esc(student.about)}</div>` : ""}${student.linkedin ? `<p style="margin-top:10px"><strong>Portfolyo:</strong> ${esc(student.linkedin)}</p>` : ""}`, "Eşleştirme ve başvuru bilgileri") : ""}
    ${company ? box("İşletme profili", `<dl class="info-grid">
      <div><dt>İşletme adı</dt><dd>${esc(company.name)}</dd></div><div><dt>Faaliyet alanı</dt><dd>${esc(company.sector)}</dd></div>
      <div><dt>TSO sicil no</dt><dd>${esc(company.registry_no)}</dd></div><div><dt>Vergi no</dt><dd>${esc(company.tax_no ?? "—")}</dd></div>
      <div><dt>Yetkili</dt><dd>${esc(company.contact_name)}</dd></div><div><dt>İlçe</dt><dd>${esc(company.district)}</dd></div>
      <div><dt>Telefon</dt><dd>${esc(company.phone ?? "—")}</dd></div><div><dt>Web sitesi</dt><dd>${esc(company.website ?? "—")}</dd></div>
      <div><dt>Adres</dt><dd>${esc(company.address ?? "—")}</dd></div><div><dt>Doğrulama</dt><dd>${esc(company.verified)}</dd></div>
    </dl>`, "TSO sicil ve iletişim bilgileri") : ""}
    ${box("Sözleşme onayları", acceptances.length ? `<div class="list">${acceptances.map((a) => `<div class="list-item"><div class="list-main"><strong>${esc(a.title)}</strong><span>${formatDateTime(a.accepted_at)} · IP: ${esc(a.ip_address ?? "—")}</span></div>${badge("Onaylandı", "success")}</div>`).join("")}</div>` : '<p class="muted">Sözleşme onayı bulunmuyor.</p>')}
  </div>`;
}

export async function adminCompanies(params) {
  const companies = await getCompanies();
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "İşletmeler", description: "Sicil doğrulama durumunu yönetin." })}
    ${flash(params)}
    ${box("İşletme listesi", `<div class="table-wrap"><table class="table"><thead><tr><th>İşletme</th><th>Sicil No</th><th>Adres</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
      ${companies.map((c) => `<tr><td data-label="İşletme"><strong>${esc(c.name)}</strong><div class="cell-sub"><a href="/admin/users/${c.user_id}" class="link-strong">Kayıt detayı</a></div></td><td data-label="Sicil No">${esc(c.registry_no)}</td><td data-label="Adres">${esc(c.address ?? "—")}</td><td data-label="Durum">${statusBadge("company", c.verified)}</td>
        <td><div class="table-actions"><form method="post" action="/admin/companies/durum"><input type="hidden" name="id" value="${c.id}"><select name="verified"><option value="beklemede"${c.verified === "beklemede" ? " selected" : ""}>beklemede</option><option value="onaylandi"${c.verified === "onaylandi" ? " selected" : ""}>onaylandi</option><option value="reddedildi"${c.verified === "reddedildi" ? " selected" : ""}>reddedildi</option></select><button class="btn btn-outline btn-xs">Kaydet</button></form><form method="post" action="/admin/companies/sil"><input type="hidden" name="id" value="${c.id}"><button class="btn btn-danger btn-xs">Sil</button></form></div></td></tr>`).join("")}
    </tbody></table></div>`)}
  </div>`;
}

export async function adminPostings(params) {
  const postings = await query("SELECT p.*, c.name AS company_name FROM postings p JOIN companies c ON c.id = p.company_id ORDER BY p.id DESC");
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "Staj ilanları", description: "Tüm ilanların durumunu yönetin." })}
    ${flash(params)}
    ${box("İlan listesi", `<div class="table-wrap"><table class="table"><thead><tr><th>İlan</th><th>İşletme</th><th>Bölüm</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
      ${postings.map((p) => `<tr><td data-label="İlan"><strong>${esc(p.title)}</strong></td><td data-label="İşletme">${esc(p.company_name)}</td><td data-label="Bölüm">${esc(p.department)}</td><td data-label="Durum">${statusBadge("posting", p.status)}</td>
        <td><div class="table-actions"><form method="post" action="/admin/postings/durum"><input type="hidden" name="id" value="${p.id}"><select name="status">${["taslak", "onay_bekliyor", "yayinda", "reddedildi", "kapandi"].map((s) => `<option value="${s}"${p.status === s ? " selected" : ""}>${s}</option>`).join("")}</select><button class="btn btn-outline btn-xs">Kaydet</button></form><form method="post" action="/admin/postings/sil"><input type="hidden" name="id" value="${p.id}"><button class="btn btn-danger btn-xs">Sil</button></form></div></td></tr>`).join("")}
    </tbody></table></div>`)}
  </div>`;
}

export async function adminApplications(params) {
  const applications = await query(`SELECT a.*, p.title AS posting_title, u.name AS student, c.name AS company
    FROM applications a JOIN postings p ON p.id = a.posting_id
    JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = p.company_id ORDER BY a.id DESC`);
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "Başvurular", description: `${applications.length} başvuru kaydı.` })}
    ${flash(params)}
    ${applications.length ? box("Başvuru listesi", `<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Öğrenci</th><th>İlan</th><th>İşletme</th><th>Durum</th><th>Tarih</th><th>İşlem</th></tr></thead><tbody>
      ${applications.map((a) => `<tr><td data-label="ID">#${a.id}</td><td data-label="Öğrenci"><strong>${esc(a.student)}</strong></td><td data-label="İlan">${esc(a.posting_title)}</td><td data-label="İşletme">${esc(a.company)}</td><td data-label="Durum">${statusBadge("application", a.status)}</td><td data-label="Tarih">${formatDate(a.created_at)}</td>
        <td><form method="post" action="/admin/basvurular/sil"><input type="hidden" name="id" value="${a.id}"><button class="btn btn-danger btn-xs">Sil</button></form></td></tr>`).join("")}
    </tbody></table></div>`) : emptyState("send", "Henüz başvuru yok", "Öğrenciler ilanlara CV yükleyerek başvurduğunda burada listelenir.")}
  </div>`;
}

export async function adminContracts(params) {
  const acceptances = await query(`SELECT u.name, c.title, ca.accepted_at, ca.ip_address FROM contract_acceptances ca
    JOIN users u ON u.id = ca.user_id JOIN contracts c ON c.id = ca.contract_id ORDER BY ca.id DESC LIMIT 100`);
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "Sözleşmeler ve onaylar", description: "Aktif metinler ve kullanıcı onay kayıtları." })}
    ${flash(params)}
    ${box("Aktif sözleşme metinleri", `<div class="contract-list">${CONTRACTS.map((c) => `<details><summary>${esc(c.title)}</summary><pre>${esc(c.content)}</pre></details>`).join("")}</div>`)}
    ${box("Onay kayıtları", acceptances.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Kullanıcı</th><th>Metin</th><th>Tarih</th><th>IP</th></tr></thead><tbody>
      ${acceptances.map((a) => `<tr><td data-label="Kullanıcı"><strong>${esc(a.name)}</strong></td><td data-label="Metin">${badge(esc(a.title), "success")}</td><td data-label="Tarih">${formatDateTime(a.accepted_at)}</td><td data-label="IP">${esc(a.ip_address ?? "—")}</td></tr>`).join("")}
    </tbody></table></div>` : '<p class="muted">Onay kaydı bulunmuyor.</p>', "Son 100 onay işlemi")}
  </div>`;
}

export async function adminAnnouncements(params) {
  const [announcements, users] = await Promise.all([
    query("SELECT a.*, u.name AS target_name FROM announcements a LEFT JOIN users u ON u.id = a.target_user_id ORDER BY a.id DESC"),
    query("SELECT id, name, email, role FROM users ORDER BY name"),
  ]);
  const labels = { all: "Tüm kullanıcılar", student: "Tüm öğrenciler", company: "Tüm işletmeler", commission: "Staj komisyonu", tso: "Devrek TSO", user: "Belirli kullanıcı" };
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Yönetim", title: "Duyurular", description: "Tüm kullanıcılara, bir role veya tek bir kullanıcıya duyuru gönderin." })}
    ${flash(params)}
    ${box("Yeni duyuru", `<form method="post" action="/admin/duyuru" class="stack">
      ${field({ label: "Başlık", name: "title", required: true, placeholder: "Örn. 2026-2027 Bahar staj başvuruları başladı" })}
      ${field({ label: "Duyuru metni", name: "body", rows: 4, required: true })}
      <div class="form-grid">${field({ label: "Hedef kitle", name: "audience", type: "select", required: true, options: Object.entries(labels).map(([value, label]) => ({ value, label })) })}
      ${field({ label: "Belirli kullanıcı (yalnızca özel duyuru)", name: "target_user_id", type: "select", options: [{ value: "", label: "Kullanıcı seçin" }, ...users.map((u) => ({ value: u.id, label: `${u.name} · ${u.email} (${u.role})` }))] })}</div>
      <div>${formButton("Duyuruyu Gönder", "primary", "send")}</div>
    </form>`)}
    ${box("Gönderilen duyurular", announcements.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Başlık</th><th>Hedef</th><th>Tarih</th><th>İşlem</th></tr></thead><tbody>
      ${announcements.map((a) => `<tr><td data-label="ID">#${a.id}</td><td data-label="Başlık"><strong>${esc(a.title)}</strong><div class="cell-sub" style="white-space:pre-line">${esc(a.body)}</div></td><td data-label="Hedef">${badge(esc(labels[a.audience] ?? a.audience) + (a.target_name ? ` · ${esc(a.target_name)}` : ""), "info")}</td><td data-label="Tarih">${formatDate(a.created_at)}</td><td><form method="post" action="/admin/duyuru/sil"><input type="hidden" name="id" value="${a.id}"><button class="btn btn-danger btn-xs">Sil</button></form></td></tr>`).join("")}
    </tbody></table></div>` : '<p class="muted">Henüz duyuru gönderilmedi.</p>', `${announcements.length} kayıt`)}
  </div>`;
}
