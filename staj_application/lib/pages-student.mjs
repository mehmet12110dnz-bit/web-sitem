import { documentHtml, esc, e, icon, alert, flash, pageHeader, statCard, sectionCard, emptyState, field, formButton, badge, statusBadge, jobCard, scoreRing, quotaMeter, companyMark } from "./views.mjs";
import { PROGRAM_NAMES, SEKTORLER, SINIFLAR, SEVIYELER, WORK_MODES, PROGRAMLAR } from "./constants.mjs";
import { getStudentByUserId, getStudentDashboard, getPostingsForStudent, getPostingWithCompany, getStudentApplications, getApplicationById, getStudentPlacements, getPlacementById, getReportsForPlacement, getEvaluations, getLandingStats } from "./queries.mjs";
import { matchScore } from "./matching.mjs";
import { formatDate, formatDateTime, todayISO, daysUntil, pct } from "./utils.mjs";

const box = (title, body, subtitle = "", actions = "") => sectionCard(title, body, subtitle, actions);

export async function studentDashboard(user, params) {
  const record = await getStudentByUserId(user.id);
  if (!record) return documentHtml({ title: "Öğrenci Paneli", body: alert("Öğrenci profili bulunamadı.", "danger") });
  const { student, applications, active, reports, pendingApps } = await getStudentDashboard(record.id);
  const recommended = (await getPostingsForStudent(student)).slice(0, 3);
  const stats = await getLandingStats();
  const program = PROGRAMLAR.find((p) => p.name === student.program);
  const missing = [];
  if (student.skills.length < 3) missing.push("en az 3 yetkinlik");
  if (!student.languages.length) missing.push("yabancı dil");
  if (!student.certificates.length) missing.push("sertifika");
  if (!student.about) missing.push("hakkında metni");
  if (!student.linkedin) missing.push("LinkedIn bağlantısı");

  const content = `<div class="section-gap">
    ${pageHeader({ eyebrow: `${formatDate(new Date().toISOString())} · ${esc(program?.group ?? "")}`, title: `Merhaba ${esc(user.name.split(" ")[0])}, kariyer yolculuğun devam ediyor`, description: "Başvurularını, staj sürecini ve haftalık raporlarını tek ekrandan takip et.", actions: `<a href="/ogrenci/ilanlar" class="btn btn-primary btn-sm">${icon("search", 16)} Staj İlanlarını Keşfet</a><a href="/ogrenci/profil" class="btn btn-outline btn-sm">Profilim</a>` })}
    ${flash(params)}
    ${student.profile_completion < 100 && missing.length ? alert(`Profilini tamamlayarak eşleşme puanını yükselt. Eksik alanlar: ${esc(missing.join(", "))}.`, "warning", "Profilini tamamla") : ""}
    <div class="grid-4">
      ${statCard("Profil Doluluğu", `%${student.profile_completion}`, `${esc(student.program)} · ${student.class_year}. Sınıf`, "user", "stat-teal")}
      ${statCard("Aktif Başvuru", pendingApps.length, "Devam eden süreç", "send", "stat-blue")}
      ${statCard("Staj İlanı", stats.postings, "Yayında", "briefcase", "stat-green")}
      ${statCard("Haftalık Rapor", reports.length, `${reports.filter((r) => r.status === "onaylandi").length} onaylı`, "book", "stat-amber")}
    </div>
    ${active ? box("Aktif stajın", `<div class="row-between"><div><strong>${esc(active.posting_title)}</strong><div class="small muted">${esc(active.company_name)} · ${formatDate(active.start_date)} — ${formatDate(active.end_date)}</div></div>${statusBadge("placement", active.status)}</div><div style="margin-top:14px">${box("Süreç", `<div class="ribbon"><span><strong>Form No:</strong> ${esc(active.form_no ?? "—")}</span><span><strong>SGK:</strong> ${esc(active.sgk_ref ?? "Bekliyor")}</span><span><strong>Danışman:</strong> ${esc(active.advisor ?? "Atanmadı")}</span></div>`)}</div>`, "Komisyon ve SGK durumu") : ""}
    <div class="split-main">
      <div class="section-gap">
        ${box("Sana önerilen ilanlar", recommended.length ? `<div class="stack-sm">${recommended.map((p) => jobCard(p, { compact: true })).join("")}</div>` : emptyState("briefcase", "Yayında ilan yok", "İşletmeler onaylandığında burada görünecek."), "Eşleşme puanına göre sıralandı", `<a href="/ogrenci/ilanlar" class="btn btn-ghost btn-sm">Tümü</a>`)}
        ${box("Son başvuruların", applications.length ? `<div class="list">${applications.slice(0, 4).map((a) => `<div class="list-item"><div class="list-main"><strong>${esc(a.posting_title)}</strong><span>${esc(a.company_name)} · ${formatDate(a.created_at)}</span></div>${statusBadge("application", a.status)}</div>`).join("")}</div>` : emptyState("send", "Henüz başvurun yok", "İlanları inceleyerek uygun bulduğun pozisyonlara CV'nle başvur.", `<a href="/ogrenci/ilanlar" class="btn btn-primary btn-sm">İlanlara Göz At</a>`))}
      </div>
      <div class="section-gap">
        ${box("Eşleşme özeti", `${scoreRing(100, 0)}<div class="action-list"><a href="/ogrenci/profil" class="action-card"><span class="action-icon">${icon("sparkles", 16)}</span><span class="action-main"><strong>Yetkinlik etiketlerini güncel tut</strong><span>Eşleşme puanının %30'u yetkinlik örtüşmesinden gelir.</span></span></a><a href="/ogrenci/ilanlar" class="action-card"><span class="action-icon">${icon("send", 16)}</span><span class="action-main"><strong>Özgeçmişini güncel tut</strong><span>PDF veya DOCX CV'nle tek adımda işletmeye başvur.</span></span></a></div>`)}
      </div>
    </div>
  </div>`;
  return content;
}

export async function studentPostings(user, params) {
  const record = await getStudentByUserId(user.id);
  if (!record) return alert("Öğrenci profili bulunamadı.", "danger");
  const postings = await getPostingsForStudent(record, {
    search: params.q, department: params.program, sector: params.sector, onlyMatching: params.uygun === "1",
  });
  const applied = new Set((await getStudentApplications(record.id)).map((a) => a.posting_id));
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Akıllı Eşleştirme", title: "Staj ilanları", description: `${postings.length} ilan listeleniyor. Puanlar bölüm uyumu, yetkinlik, not ortalaması ve dil bilgisine göre hesaplanır.`, actions: badge(`${esc(record.program)}`, "info") })}
    <form class="filter-bar" method="get" action="/ogrenci/ilanlar">
      <div class="field search-field"><label for="q">Ara</label><input id="q" name="q" value="${esc(params.q ?? "")}" placeholder="İlan başlığı, işletme veya anahtar kelime"></div>
      <div class="field"><label for="program">Program</label><select id="program" name="program"><option value="">Tüm programlar</option>${PROGRAM_NAMES.map((p) => `<option value="${esc(p)}"${params.program === p ? " selected" : ""}>${esc(p)}</option>`).join("")}</select></div>
      <div class="field"><label for="sector">Sektör</label><select id="sector" name="sector"><option value="">Tüm sektörler</option>${SEKTORLER.map((s) => `<option value="${esc(s)}"${params.sector === s ? " selected" : ""}>${esc(s)}</option>`).join("")}</select></div>
      <label class="check-chip" style="height:37px"><input type="checkbox" name="uygun" value="1"${params.uygun === "1" ? " checked" : ""}><span>Sadece bölümüme uygun</span></label>
      <button class="btn btn-primary" type="submit">Filtrele</button>
    </form>
    ${postings.length ? `<div class="job-grid">${postings.map((p) => jobCard(p, { applied: applied.has(p.id) })).join("")}</div>` : emptyState("briefcase", "İlan bulunamadı", "Filtreleri değiştirerek tekrar deneyin.")}
  </div>`;
}

export async function studentPostingDetail(user, id, params) {
  const record = await getStudentByUserId(user.id);
  const posting = await getPostingWithCompany(id);
  if (!record || !posting) return alert("İlan bulunamadı.", "danger");
  const match = matchScore(record, posting);
  const application = (await getStudentApplications(record.id)).find((a) => a.posting_id === posting.id);
  const accepted = posting.accepted ?? 0;
  const today = todayISO();
  const quotaFull = accepted >= posting.quota;
  const deadlinePassed = posting.deadline ? posting.deadline < today : false;
  const beforeStart = posting.apply_start ? posting.apply_start > today : false;
  const closed = deadlinePassed || beforeStart;
  return `<div class="section-gap">
    <a href="/ogrenci/ilanlar" class="back-link">${icon("arrow", 15, "back-arrow")} İlan listesine dön</a>
    ${pageHeader({ eyebrow: esc(posting.company_sector), title: esc(posting.title), description: `${esc(posting.company_name)} · ${esc(posting.company_district)} · ${esc(posting.period)}`, actions: `${badge("TSO Onaylı İşletme", "success", true)}${statusBadge("posting", posting.status)}` })}
    ${flash(params)}
    <div class="split-main"><div class="section-gap">
      ${box("İşletme", `<div class="job-head"><div class="job-title"><h3>${esc(posting.company_name)}</h3><p>${esc(posting.company_sector)} · ${esc(posting.company_district)}</p><div class="chips">${(posting.benefits || []).map((b) => `<span class="chip chip-amber">${icon("check", 11)} ${esc(b)}</span>`).join("")}</div></div><div class="job-match">${scoreRing(match.score, 66)}<small>${esc(match.level)}</small></div></div>`)}
      ${box("İlan açıklaması", `<p style="font-size:.9rem;line-height:1.7;color:var(--ink-soft)">${esc(posting.description)}</p>
        <dl class="info-grid" style="margin-top:20px">
          <div><dt>${icon("graduation", 14)} Aranan program</dt><dd>${esc(posting.department)}</dd></div>
          <div><dt>${icon("calendar", 14)} Staj dönemi</dt><dd>${esc(posting.period)}</dd></div>
          <div><dt>${icon("clock", 14)} Başvuru aralığı</dt><dd>${posting.apply_start ? formatDate(posting.apply_start) + " – " : ""}${formatDate(posting.deadline)}</dd></div>
          <div><dt>${icon("briefcase", 14)} Çalışma şekli</dt><dd>${esc(WORK_MODES[posting.work_mode] ?? posting.work_mode)}</dd></div>
          <div><dt>${icon("wallet", 14)} Ücret / imkan</dt><dd>${esc(posting.wage || "Belirtilmedi")}</dd></div>
          <div><dt>${icon("pin", 14)} Adres</dt><dd>${esc(posting.company_address || "Devrek / Zonguldak")}</dd></div>
          ${posting.requirements ? `<div><dt>${icon("award", 14)} Aranan nitelikler</dt><dd style="white-space:pre-line">${esc(posting.requirements)}</dd></div>` : ""}
        </dl>`)}
      ${box("Aranan yetkinlikler", `<div class="chips">${posting.skills.length ? posting.skills.map((skill) => {
        const owned = record.skills.some((s) => s.toLocaleLowerCase("tr") === skill.toLocaleLowerCase("tr"));
        return `<span class="chip ${owned ? "chip-brand" : ""}">${owned ? icon("check", 12) : ""} ${esc(skill)}</span>`;
      }).join("") : '<span class="muted small">Özel yetkinlik şartı belirtilmemiş.</span>'}</div>`, "Eşleşme puanının %30'unu oluşturur")}
    </div><div class="section-gap">
      ${box("Eşleşme analizi", `<div class="match-panel"><div class="match-top">${scoreRing(match.score, 64)}<div><h3>${esc(match.level)} eşleşme</h3><p>Bölüm, yetkinlik, GPA ve dil kriterlerine göre</p></div></div>${match.factors.map((f) => `<div class="factor"><div class="factor-head"><span>${esc(f.label)}</span><strong>${f.points}/${f.max}</strong></div><div class="factor-bar"><span style="width:${(f.points / f.max) * 100}%"></span></div><p>${esc(f.detail)}</p></div>`).join("")}</div>`)}
      ${box(application ? "Başvuru durumun" : "Bu ilana başvur", application ? `<div class="stack-sm"><div class="row-between">${statusBadge("application", application.status)}<span class="small muted">${formatDate(application.created_at)}</span></div>${application.company_note ? `<div class="report-note"><strong>İşletme notu / gerekçe</strong>${esc(application.company_note)}</div>` : ""}<a href="/ogrenci/basvurular" class="btn btn-outline btn-sm btn-block">Başvurularımı Gör</a></div>` : `<form method="post" action="/basvuru" enctype="multipart/form-data" class="stack-sm">
        <input type="hidden" name="posting_id" value="${posting.id}">
        ${quotaFull ? alert("Bu ilanın kontenjanı dolmuş görünüyor.", "warning") : ""}
        ${beforeStart ? alert(`Başvurular ${formatDate(posting.apply_start)} tarihinde başlayacak.`, "warning") : ""}
        ${deadlinePassed ? alert("Başvuru süresi doldu; bu ilana başvurular otomatik olarak kapatıldı.", "danger") : ""}
        ${field({ label: "Özgeçmiş (CV)", name: "cv", type: "file", required: true, hint: "PDF, DOC veya DOCX · en fazla 5 MB. CV'niz doğrudan işletmeye iletilir.", accept: ".pdf,.doc,.docx" })}
        <div class="row-between">${quotaMeter(posting.quota, accepted)}${badge(`%${match.score} uyum`, "success")}</div>
        <button type="submit" class="btn btn-primary btn-block"${quotaFull || closed ? " disabled" : ""}>${icon("send", 16)} CV ile Başvur</button>
        <p class="small muted">Niyet mektubu gerekmez. Yüklediğiniz CV işletme yetkilisine doğrudan gönderilir.</p>
      </form>`)}
    </div></div>
  </div>`;
}

export async function studentApplications(user, params) {
  const record = await getStudentByUserId(user.id);
  if (!record) return alert("Öğrenci profili bulunamadı.", "danger");
  const applications = await getStudentApplications(record.id);
  const placements = await getStudentPlacements(record.id);
  const open = applications.filter((a) => !["reddedildi", "geri_cekildi"].includes(a.status));
  const closed = applications.filter((a) => ["reddedildi", "geri_cekildi"].includes(a.status));
  const card = (a) => `<div class="report-item"><div class="report-head"><div class="row" style="gap:11px">${companyMark(a.company_name, a.company_logo, 38)}<div><h4>${esc(a.posting_title)}</h4><p>${esc(a.company_name)} · Başvuru: ${formatDate(a.created_at)}</p></div></div>${statusBadge("application", a.status)}</div>
    <div style="margin-top:12px">${a.interview_at && a.status === "mulakat" ? `<div class="notice">${icon("calendar", 17)}<span><strong>Mülakat randevusu:</strong> ${formatDateTime(a.interview_at)} · ${esc(a.company_name)} yetkilisi ile görüşmeniz planlandı.</span></div>` : ""}</div>
    ${a.cv_filename ? `<div class="small muted" style="margin-top:8px">${icon("file", 13)} Yüklenen CV: <strong>${esc(a.cv_filename)}</strong></div>` : ""}
    ${a.company_note ? `<div class="report-note"><strong>${a.status === "reddedildi" ? "Reddedilme gerekçesi" : "İşletme notu"}</strong>${esc(a.company_note)}</div>` : ""}
    <div class="row-between" style="margin-top:12px"><a href="/ogrenci/ilanlar/${a.posting_id}" class="btn btn-ghost btn-sm">İlanı Gör</a><div class="row">
      ${["gonderildi", "inceleniyor"].includes(a.status) ? `<a href="/ogrenci/basvurular/${a.id}/duzenle" class="btn btn-outline btn-sm">${icon("edit", 14)} Başvuruyu Düzenle</a>` : ""}
      ${a.status === "teklif" ? `<form method="post" action="/basvuru/teklif"><input type="hidden" name="application_id" value="${a.id}"><button class="btn btn-primary btn-sm">${icon("check", 15)} Teklifi Kabul Et</button></form>` : ""}
      ${["gonderildi", "inceleniyor", "mulakat"].includes(a.status) ? `<form method="post" action="/basvuru/geri-cek"><input type="hidden" name="application_id" value="${a.id}"><button class="btn btn-danger btn-sm">Başvuruyu Geri Çek</button></form>` : ""}
    </div></div></div>`;
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Başvuru Yönetimi", title: "Başvurularım", description: "İşletmelere ilettiğin başvuruların güncel durumu, mülakat davetleri ve kesinleşen yerleştirmeler.", actions: `<a href="/ogrenci/ilanlar" class="btn btn-primary btn-sm">${icon("plus", 15)} Yeni Başvuru</a>` })}
    ${flash(params)}
    <div class="grid-4">
      ${statCard("Toplam Başvuru", applications.length, `${open.length} açık süreç`, "send", "stat-blue")}
      ${statCard("Mülakat / Teklif", applications.filter((a) => ["mulakat", "teklif"].includes(a.status)).length, "Yanıt bekleyen aşama", "users", "stat-amber")}
      ${statCard("Kesinleşen Staj", placements.length, "Yerleştirme kaydı", "checkCircle", "stat-green")}
      ${statCard("Kapanan Başvuru", closed.length, "Red veya geri çekme", "x", "stat-slate")}
    </div>
    ${placements.length ? box("Kesinleşen yerleştirmelerim", `<div class="stack-sm">${placements.map((p) => `<div class="report-item"><div class="report-head"><div class="row" style="gap:11px">${companyMark(p.company_name, p.company_logo, 38)}<div><h4>${esc(p.company_name)}</h4><p>${esc(p.posting_title)} · ${esc(p.posting_period)}</p></div></div>${statusBadge("placement", p.status)}</div><div class="ribbon" style="margin-top:12px"><span><strong>Form No:</strong> ${esc(p.form_no ?? "—")}</span><span><strong>Danışman:</strong> ${esc(p.advisor ?? "Atanmadı")}</span><span><strong>Tarih:</strong> ${formatDate(p.start_date)} — ${formatDate(p.end_date)}</span><span><strong>SGK:</strong> ${esc(p.sgk_ref ?? "Bekliyor")}</span></div></div>`).join("")}</div>`, "Staj süreci ve resmi işlem durumu") : ""}
    ${box("Açık başvurular", open.length ? `<div class="stack-sm">${open.map(card).join("")}</div>` : emptyState("send", "Açık başvurun yok", "Staj ilanlarını inceleyerek yeni bir başvuru oluşturabilirsin."), `${open.length} süreç devam ediyor`)}
    ${closed.length ? box("Kapanan başvurular", `<div class="stack-sm">${closed.map(card).join("")}</div>`, "Reddedilen başvuruların gerekçeleri aşağıda gösterilir") : ""}
  </div>`;
}

export async function studentApplicationEdit(user, id, params) {
  const record = await getStudentByUserId(user.id);
  const application = await getApplicationById(id);
  if (!record || !application || application.student_id !== record.id) return alert("Başvuru bulunamadı.", "danger");
  const editable = ["gonderildi", "inceleniyor"].includes(application.status);
  return `<div class="section-gap"><a href="/ogrenci/basvurular" class="back-link">${icon("arrow", 15, "back-arrow")} Başvurularıma dön</a>
    ${pageHeader({ eyebrow: "Başvuru düzenleme", title: esc(application.posting_title), description: `${esc(application.company_name)} · Yüklediğiniz CV'yi güncelleyebilirsiniz.`, actions: statusBadge("application", application.status) })}
    ${flash(params)}
    ${editable ? box("Özgeçmişi güncelle", `${application.cv_filename ? alert(`Şu anki CV: <strong>${esc(application.cv_filename)}</strong>`, "info") : ""}
      <form method="post" action="/basvuru/duzenle" enctype="multipart/form-data" class="stack">
        <input type="hidden" name="application_id" value="${application.id}">
        ${field({ label: "Yeni özgeçmiş (CV)", name: "cv", type: "file", required: true, hint: "PDF, DOC veya DOCX · en fazla 5 MB", accept: ".pdf,.doc,.docx" })}
        <div class="row" style="justify-content:flex-end"><a href="/ogrenci/basvurular" class="btn btn-ghost">Vazgeç</a><button type="submit" class="btn btn-primary">${icon("check", 16)} CV'yi Güncelle</button></div>
      </form>`, "Yeni dosya yüklendiğinde eski CV kaldırılır ve işletmeye bildirilir") : alert("Bu aşamadaki başvuru artık düzenlenemez.", "info")}
  </div>`;
}

export async function studentDefter(user, params) {
  const record = await getStudentByUserId(user.id);
  const placements = record ? await getStudentPlacements(record.id) : [];
  const active = placements.find((p) => p.status === "sgk_tamam") ?? placements[0];
  const reports = active ? await getReportsForPlacement(active.id) : [];
  const evals = active ? await getEvaluations(active.id) : [];
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Dijital Staj Defteri", title: "Haftalık raporlar ve değerlendirme", description: "Staj sürecinizi hafta hafta kaydedin, danışman onayını ve performans değerlendirmenizi izleyin." })}
    ${flash(params)}
    ${active ? box("Staj bilgileri", `<div class="ribbon"><span><strong>İşletme:</strong> ${esc(active.company_name)}</span><span><strong>Başlangıç:</strong> ${formatDate(active.start_date)}</span><span><strong>Bitiş:</strong> ${formatDate(active.end_date)}</span><span><strong>Durum:</strong> ${esc(active.status)}</span></div>
      <form method="post" action="/defter" class="stack" style="margin-top:16px">
        <input type="hidden" name="placement_id" value="${active.id}">
        <div class="form-grid">${field({ label: "Hafta no", name: "week_no", type: "number", required: true, value: reports.length + 1, extra: 'min="1" max="30"' })}${field({ label: "Çalışma saati", name: "hours", type: "number", required: true, value: 40, extra: 'min="1" max="60"' })}</div>
        ${field({ label: "Başlık", name: "title", required: true, placeholder: "Örn. 1. hafta: Oryantasyon" })}
        ${field({ label: "Çalışma içeriği", name: "content", rows: 5, required: true, placeholder: "Bu hafta yaptığınız çalışmaları özetleyin..." })}
        <div>${formButton("Raporu Gönder", "primary", "send")}</div>
      </form>`) : emptyState("book", "Aktif staj kaydı yok", "Yerleştirmeniz komisyon tarafından onaylandığında defteriniz açılır.")}
    ${box("Haftalık raporlar", reports.length ? `<div class="stack-sm">${reports.map((r) => `<div class="report-item"><div class="report-head"><div><h4>${r.week_no}. Hafta · ${esc(r.title)}</h4><p>${formatDate(r.created_at)} · ${r.hours} saat</p></div>${statusBadge("report", r.status)}</div><p class="report-body">${esc(r.content)}</p>${r.advisor_note ? `<div class="report-note"><strong>Danışman notu</strong>${esc(r.advisor_note)}</div>` : ""}</div>`).join("")}</div>` : emptyState("file", "Henüz rapor yok", "İlk haftalık raporunuzu yukarıdan gönderebilirsiniz."))}
    ${evals.length ? box("Değerlendirmeler", `<div class="stack-sm">${evals.map((ev) => `<div class="report-note"><strong>${ev.evaluator === "isletme" ? "İşletme değerlendirmesi" : "Danışman değerlendirmesi"} · ${formatDate(ev.created_at)}</strong><p>Puntualite ${ev.punctuality}/5 · İş kalitesi ${ev.quality}/5 · Öğrenme ${ev.learning}/5 · İletişim ${ev.communication}/5</p>${ev.comment ? `<p>${esc(ev.comment)}</p>` : ""}</div>`).join("")}</div>`) : ""}
  </div>`;
}

export async function studentProfile(user, params) {
  const record = await getStudentByUserId(user.id);
  if (!record) return alert("Öğrenci profili bulunamadı.", "danger");
  const s = record;
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Hesabım", title: "Öğrenci profilim", description: "Bilgileriniz kaydedildiğinde eşleşme puanınız yeniden hesaplanır." })}
    ${flash(params)}
    ${box("Özet", `<div class="row" style="gap:12px;align-items:center">${companyMark(user.name, "#0f766e", 56)}<div><h3>${esc(user.name)}</h3><p>${esc(s.program)} · ${s.class_year}. Sınıf · ${esc(user.email)}</p></div></div>
      <div class="chips" style="margin-top:14px"><span class="chip">GPA ${Number(s.gpa).toFixed(2)}</span><span class="chip">${s.class_year}. Sınıf</span><span class="chip">${icon("calendar", 12)} Kayıt: ${formatDate(new Date().toISOString())}</span></div>
      <div style="margin-top:14px"><div class="progress-label"><span>Profil doluluğu</span><strong>%${s.profile_completion}</strong></div><div class="progress"><span style="width:${s.profile_completion}%"></span></div></div>`, "Dijital özgeçmişin")}
    ${box("Profil bilgileri", `<form method="post" action="/ogrenci/profil" class="stack">
      <div class="form-grid">${field({ label: "Ad soyad", name: "name", required: true, value: user.name })}${field({ label: "Telefon", name: "phone", value: s.phone ?? "", placeholder: "0 (5xx) 000 00 00" })}</div>
      <div class="form-grid">${field({ label: "Öğrenci numarası", name: "student_no", value: s.student_no, extra: "disabled" })}${field({ label: "Program", name: "program", value: s.program, extra: "disabled" })}</div>
      <div class="form-grid">${field({ label: "Sınıf", name: "class_year", type: "select", value: s.class_year, options: SINIFLAR.map((y) => ({ value: y, label: `${y}. Sınıf` })) })}${field({ label: "Not ortalaması (GPA)", name: "gpa", type: "number", value: s.gpa, extra: 'step="0.01" min="0" max="4"', hint: "4.00 üzerinden" })}</div>
      ${field({ label: "LinkedIn / portfolyo bağlantısı", name: "linkedin", value: s.linkedin ?? "" })}
      ${field({ label: "Teknik ve mesleki yetkinlikler", name: "skills", rows: 2, value: s.skills.join(", "), hint: "Virgülle ayırın" })}
      <div class="form-grid">${field({ label: "Sertifikalar", name: "certificates", rows: 2, value: s.certificates.join(", "), hint: "Virgülle ayırın" })}${field({ label: "İlgi alanları", name: "interests", rows: 2, value: s.interests.join(", "), hint: "Virgülle ayırın" })}</div>
      <div class="form-grid">${field({ label: "1. dil", name: "language_names", value: s.languages[0]?.name ?? "", placeholder: "İngilizce" })}${field({ label: "1. dil seviyesi", name: "language_levels", type: "select", value: s.languages[0]?.level ?? "Orta", options: SEVIYELER })}</div>
      ${field({ label: "Hakkında", name: "about", rows: 4, value: s.about ?? "", placeholder: "Kendinizi kısaca tanıtın..." })}
      <div>${formButton("Bilgileri Kaydet", "primary", "check")}</div>
    </form>`)}
  </div>`;
}
