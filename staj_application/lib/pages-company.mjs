import { documentHtml, esc, icon, alert, flash, pageHeader, statCard, sectionCard, emptyState, field, badge, statusBadge, companyMark, scoreRing, formButton } from "./views.mjs";
import { PROGRAM_NAMES, SEKTORLER, DONEMLER, IMKANLAR, YETKINLIKLER, WORK_MODES } from "./constants.mjs";
import { getCompanyByUserId, getCompanyDashboard, getCompanyPostings, getPostingWithCompany, getCompanyApplications, getApplicationById, getStudentById, getPostingsForStudent, getStudentPlacements, getCompanyPlacements, getReportsForPlacement, getEvaluations, getPendingPostings, getReportQueue } from "./queries.mjs";
import { matchScore } from "./matching.mjs";
import { formatDate, formatDateTime, todayISO, addDaysISO, daysUntil, average } from "./utils.mjs";

const box = (title, body, subtitle = "", actions = "") => sectionCard(title, body, subtitle, actions);

export async function companyDashboard(user, params) {
  const company = await getCompanyByUserId(user.id);
  if (!company) return alert("İşletme profili bulunamadı.", "danger");
  const d = await getCompanyDashboard(company.id);
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: company.sector, title: `Merhaba ${esc(user.name.split(" ")[0])}, ${esc(company.name)}`, description: "İlanlarınızı, aday başvurularını ve stajyer süreçlerini tek ekrandan yönetin.", actions: `<a href="/isletme/ilanlar/yeni" class="btn btn-primary btn-sm">${icon("plus", 15)} Yeni İlan</a>` })}
    ${flash(params)}
    ${company.verified !== "onaylandi" ? alert("İşletme kaydınız Devrek TSO üye sicil doğrulaması bekliyor. Onay sonrası ilan oluşturabilirsiniz.", "warning", "Doğrulama bekliyor") : ""}
    <div class="grid-4">
      ${statCard("Yayındaki İlan", d.activePostings, `${d.postings.length} toplam ilan`, "briefcase", "stat-teal")}
      ${statCard("Yeni Başvuru", d.newApplications, `${d.applications.length} toplam başvuru`, "send", "stat-blue")}
      ${statCard("Aktif Stajyer", d.interns.length, "SGK tamam", "users", "stat-green")}
      ${statCard("Doğrulama", esc(company.verified), "Devrek TSO sicil", "shield", "stat-amber")}
    </div>
    <div class="split-main"><div class="section-gap">
      ${box("Son başvurular", d.applications.length ? `<div class="list">${d.applications.slice(0, 5).map((a) => `<div class="list-item"><div class="list-main"><strong>${esc(a.student_name)}</strong><span>${esc(a.posting_title)} · ${formatDate(a.created_at)}</span></div>${statusBadge("application", a.status)}<a href="/isletme/basvurular/${a.id}" class="btn btn-ghost btn-xs">İncele</a></div>`).join("")}</div>` : emptyState("send", "Henüz başvuru yok", "İlanınız yayına alındığında öğrenci başvuruları burada görünür."))}
      ${box("İlanlarım", d.postings.length ? `<div class="list">${d.postings.slice(0, 5).map((p) => `<div class="list-item"><div class="list-main"><strong>${esc(p.title)}</strong><span>${esc(p.department)} · ${esc(WORK_MODES[p.work_mode] ?? p.work_mode)} · ${formatDate(p.deadline)}</span></div>${statusBadge("posting", p.status)}<a href="/isletme/ilanlar/${p.id}" class="btn btn-ghost btn-xs">Düzenle</a></div>`).join("")}</div>` : emptyState("briefcase", "İlanınız yok", "İlk staj ilanınızı oluşturun."))}
    </div><div class="section-gap">
      ${box("İşletme bilgileri", `<dl class="info-grid"><div><dt>TSO sicil</dt><dd>${esc(company.registry_no)}</dd></div><div><dt>Sektör</dt><dd>${esc(company.sector)}</dd></div><div><dt>Adres</dt><dd>${esc(company.address ?? "—")}</dd></div><div><dt>Telefon</dt><dd>${esc(company.phone ?? "—")}</dd></div><div><dt>Onay tarihi</dt><dd>${company.verified_at ? formatDate(company.verified_at) : "Bekliyor"}</dd></div></dl>`)}
    </div></div>
  </div>`;
}

export async function companyPostings(user, params) {
  const company = await getCompanyByUserId(user.id);
  if (!company) return alert("İşletme bulunamadı.", "danger");
  const postings = await getCompanyPostings(company.id);
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "İlan Yönetimi", title: "Staj ilanlarım", description: "İlan oluşturun, düzenleyin, geri alın, kapatın veya silin.", actions: `<a href="/isletme/ilanlar/yeni" class="btn btn-primary btn-sm">${icon("plus", 15)} Yeni İlan</a>` })}
    ${flash(params)}
    ${postings.length ? box("İlanlar", `<div class="table-wrap"><table class="table"><thead><tr><th>İlan</th><th>Bölüm</th><th>Başvuru aralığı</th><th>Çalışma</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
      ${postings.map((p) => `<tr>
        <td data-label="İlan"><strong>${esc(p.title)}</strong><div class="cell-sub">${p.application_count} başvuru · ${p.quota} kontenjan</div></td>
        <td data-label="Bölüm">${esc(p.department)}</td>
        <td data-label="Başvuru aralığı">${p.apply_start ? formatDate(p.apply_start) + " – " : ""}${formatDate(p.deadline)}${p.deadline && daysUntil(p.deadline) < 7 && p.status === "yayinda" ? `<div class="cell-sub" style="color:var(--amber-dark)">${Math.max(0, daysUntil(p.deadline))} gün kaldı</div>` : ""}</td>
        <td data-label="Çalışma">${esc(WORK_MODES[p.work_mode] ?? p.work_mode)}</td>
        <td data-label="Durum">${statusBadge("posting", p.status)}${p.commission_note && p.status === "reddedildi" ? `<div class="cell-sub">${esc(p.commission_note)}</div>` : ""}</td>
        <td><div class="table-actions">
          <a href="/isletme/ilanlar/${p.id}" class="btn btn-outline btn-xs">Düzenle</a>
          ${p.status !== "taslak" ? `<form method="post" action="/isletme/ilanlar/geri-al"><input type="hidden" name="posting_id" value="${p.id}"><button class="btn btn-ghost btn-xs">Geri Al</button></form>` : ""}
          ${["yayinda", "onay_bekliyor"].includes(p.status) ? `<form method="post" action="/isletme/ilanlar/kapat"><input type="hidden" name="posting_id" value="${p.id}"><button class="btn btn-danger btn-xs">Kapat</button></form>` : ""}
          <form method="post" action="/isletme/ilanlar/sil"><input type="hidden" name="posting_id" value="${p.id}"><button class="btn btn-danger btn-xs">Sil</button></form>
        </div></td>
      </tr>`).join("")}</tbody></table></div>`) : emptyState("briefcase", "Henüz ilan oluşturmadınız", "TSO onayınız tamamlandığında ilan yayınlayabilirsiniz.")}
  </div>`;
}

export function postingForm(company, posting = null, params = {}) {
  const editing = Boolean(posting);
  const p = posting ?? {};
  const checkedList = (values, key) => (values ?? []).includes(key) ? " checked" : "";
  return `<div class="section-gap">
    <a href="/isletme/ilanlar" class="back-link">${icon("arrow", 15, "back-arrow")} İlan listesine dön</a>
    ${pageHeader({ eyebrow: company.name, title: editing ? "İlanı düzenle" : "Yeni staj ilanı", description: editing ? "Değişiklikler kaydedildiğinde ilan yeniden staj komisyonu onayına gönderilir." : "Staj ilanınızı oluşturun; komisyon onayı sonrası öğrencilere gösterilir." })}
    ${flash(params)}
    ${box("İlan bilgileri", `<form method="post" action="${editing ? "/isletme/ilanlar/guncelle" : "/isletme/ilanlar/yeni"}" class="stack">
      ${editing ? `<input type="hidden" name="posting_id" value="${p.id}">` : ""}
      <div class="form-grid">${field({ label: "İlan başlığı", name: "title", required: true, value: p.title ?? "", placeholder: "Örn. Siber Güvenlik Stajyeri" })}${field({ label: "Aranan program / bölüm", name: "department", type: "select", required: true, value: p.department ?? "", options: [{ value: "", label: "Program seçin" }, ...PROGRAM_NAMES] })}</div>
      <div class="form-grid-3">
        ${field({ label: "Kontenjan", name: "quota", type: "number", required: true, value: p.quota ?? 1, extra: 'min="1" max="20"' })}
        ${field({ label: "Staj dönemi", name: "period", type: "select", required: true, value: p.period ?? DONEMLER[1], options: DONEMLER })}
        ${field({ label: "Ücret bilgisi", name: "wage", value: p.wage ?? "", placeholder: "Asgari ücret + servis" })}
      </div>
      <div class="form-grid">
        ${field({ label: "Başvuru başlangıç tarihi", name: "apply_start", type: "date", value: p.apply_start ?? todayISO(), hint: "Bu tarihten önce başvuru alınmaz" })}
        ${field({ label: "Başvuru bitiş tarihi", name: "deadline", type: "date", value: p.deadline ?? addDaysISO(todayISO(), 30), hint: "Bu tarihten sonra başvurular otomatik kapanır" })}
        ${field({ label: "Çalışma şekli", name: "work_mode", type: "select", required: true, value: p.work_mode ?? "ofis", options: Object.entries(WORK_MODES).map(([value, label]) => ({ value, label })) })}
      </div>
      ${field({ label: "İlan açıklaması", name: "description", rows: 5, required: true, value: p.description ?? "", placeholder: "Stajyerin görev alacağı süreçleri ve sağlanacak deneyimi anlatın..." })}
      ${field({ label: "Aranan nitelikler", name: "requirements", rows: 2, value: p.requirements ?? "", hint: "Örn. en az 2. sınıf, Linux bilgisi, İngilizce okuma" })}
      <div class="field"><label>Aranan yetkinlikler</label><div class="check-grid">${YETKINLIKLER.map((skill) => `<label class="check-chip"><input type="checkbox" name="skills" value="${esc(skill)}"${checkedList(p.skills, skill)}><span>${esc(skill)}</span></label>`).join("")}</div><small>Seçilen etiketler öğrenci eşleşme puanında kullanılır.</small></div>
      <div class="form-grid"><div class="field"><label>Sağlanan imkanlar</label><div class="check-grid">${IMKANLAR.map((item) => `<label class="check-chip"><input type="checkbox" name="benefits" value="${esc(item)}"${checkedList(p.benefits, item)}><span>${esc(item)}</span></label>`).join("")}</div></div><div></div></div>
      <div class="row" style="justify-content:flex-end"><a href="/isletme/ilanlar" class="btn btn-ghost">Vazgeç</a><button type="submit" class="btn btn-primary">${icon(editing ? "check" : "send", 16)} ${editing ? "Değişiklikleri Kaydet" : "İlanı Onaya Gönder"}</button></div>
    </form>`)}
  </div>`;
}

export async function companyApplications(user, params) {
  const company = await getCompanyByUserId(user.id);
  if (!company) return alert("İşletme bulunamadı.", "danger");
  const applications = await getCompanyApplications(company.id);
  const postings = await getCompanyPostings(company.id);
  const groups = { tumu: [], yeni: ["gonderildi"], inceleniyor: ["inceleniyor"], mulakat: ["mulakat"], teklif: ["teklif"], kabul: ["kabul"], kapali: ["reddedildi", "geri_cekildi"] };
  const durum = groups[params.durum] ? params.durum : "tumu";
  const ilan = Number(params.ilan) || 0;
  const q = (params.q ?? "").trim().toLocaleLowerCase("tr");
  const filtered = applications.filter((a) => {
    if (ilan && a.posting_id !== ilan) return false;
    if (groups[durum].length && !groups[durum].includes(a.status)) return false;
    if (q && !`${a.student_name} ${a.posting_title} ${a.student_program}`.toLocaleLowerCase("tr").includes(q)) return false;
    return true;
  });
  const studentCache = new Map();
  for (const a of filtered) {
    if (!studentCache.has(a.student_id)) studentCache.set(a.student_id, await getStudentById(a.student_id));
  }
  const scored = filtered.map((a) => {
    const student = studentCache.get(a.student_id);
    const posting = postings.find((p) => p.id === a.posting_id);
    return { a, match: student && posting ? matchScore(student, posting) : null };
  });
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Aday Havuzu", title: "Başvurular", description: "CV'leri inceleyin, mülakat planlayın ve ret gerekçesini öğrenciye iletin." })}
    ${flash(params)}
    <form class="filter-bar" method="get" action="/isletme/basvurular">
      <div class="field search-field"><label for="q">Ara</label><input id="q" name="q" value="${esc(params.q ?? "")}" placeholder="Öğrenci, ilan veya program"></div>
      <div class="field"><label for="ilan">İlan</label><select id="ilan" name="ilan"><option value="">Tüm ilanlar</option>${postings.map((p) => `<option value="${p.id}"${ilan === p.id ? " selected" : ""}>${esc(p.title)}</option>`).join("")}</select></div>
      <div class="field"><label for="durum">Durum</label><select id="durum" name="durum">${Object.keys(groups).map((k) => `<option value="${k}"${durum === k ? " selected" : ""}>${k}</option>`).join("")}</select></div>
      <button class="btn btn-primary" type="submit">Filtrele</button>
    </form>
    ${scored.length ? box("Başvurular", `<div class="list">${scored.map(({ a, match }) => `<div class="list-item">
      <div class="list-main"><strong>${esc(a.student_name)}</strong><span>${esc(a.posting_title)} · ${esc(a.student_program)} · ${esc(a.student_no)}</span>${a.cv_filename ? `<small>${icon("file", 12)} ${esc(a.cv_filename)}</small>` : ""}</div>
      ${match ? badge(`%${match.score} uyum`, "success") : ""}${statusBadge("application", a.status)}
      <a href="/isletme/basvurular/${a.id}" class="btn btn-outline btn-sm">İncele</a>
    </div>`).join("")}</div>`, `${scored.length} başvuru`) : emptyState("send", "Başvuru bulunamadı", "Filtreleri değiştirerek tekrar deneyin.")}
  </div>`;
}

export async function companyApplicationDetail(user, id, params) {
  const company = await getCompanyByUserId(user.id);
  const application = await getApplicationById(id);
  if (!company || !application || application.company_id !== company.id) return alert("Başvuru bulunamadı.", "danger");
  const student = await getStudentById(application.student_id);
  const posting = await getPostingWithCompany(application.posting_id);
  const match = student && posting ? matchScore(student, posting) : null;
  const final = ["kabul", "geri_cekildi"].includes(application.status);
  const nextOptions = application.status === "gonderildi"
    ? [{ value: "inceleniyor", label: "İncelemeye al" }, { value: "reddedildi", label: "Başvuruyu reddet" }]
    : application.status === "inceleniyor"
      ? [{ value: "mulakat", label: "Mülakata davet et" }, { value: "teklif", label: "Staj teklifi ver" }, { value: "reddedildi", label: "Başvuruyu reddet" }]
      : application.status === "mulakat"
        ? [{ value: "teklif", label: "Staj teklifi ver" }, { value: "reddedildi", label: "Başvuruyu reddet" }]
        : application.status === "teklif"
          ? [{ value: "reddedildi", label: "Teklifi geri çek / reddet" }] : [];
  return `<div class="section-gap">
    <a href="/isletme/basvurular" class="back-link">${icon("arrow", 15, "back-arrow")} Başvurulara dön</a>
    ${pageHeader({ eyebrow: esc(application.student_program), title: esc(application.student_name), description: `${esc(application.posting_title)} · Başvuru: ${formatDate(application.created_at)}`, actions: statusBadge("application", application.status) })}
    ${flash(params)}
    <div class="split-main"><div class="section-gap">
      ${box("Özgeçmiş (CV)", application.cv_path ? `<div class="row-between"><div><strong>${esc(application.cv_filename ?? "Özgeçmiş")}</strong><div class="small muted">CV doğrudan aday tarafından yüklendi</div></div><a href="/api/cv/${application.id}" class="btn btn-primary btn-sm" download>${icon("download", 15)} CV'yi İndir</a></div>` : `<p class="muted">Bu başvuruda CV dosyası bulunmuyor.</p>`, "Adayın yüklediği başvuru dosyası")}
      ${box("Aday profili", student ? `<div class="stack-sm">${student.about ? `<p style="font-size:.88rem;line-height:1.65">${esc(student.about)}</p>` : ""}<div><div class="eyebrow" style="margin-bottom:6px">Yetkinlikler</div><div class="chips">${student.skills.length ? student.skills.map((s) => `<span class="chip chip-brand">${esc(s)}</span>`).join("") : '<span class="small muted">Tanımlanmamış</span>'}</div></div><dl class="info-grid"><div><dt>Öğrenci no</dt><dd>${esc(student.student_no)}</dd></div><div><dt>Sınıf</dt><dd>${student.class_year}. Sınıf</dd></div><div><dt>GPA</dt><dd>${Number(student.gpa).toFixed(2)}</dd></div><div><dt>Telefon</dt><dd>${esc(student.phone ?? "—")}</dd></div><div><dt>E-posta</dt><dd>${esc(application.student_name ? "Profil üzerinden" : "—")}</dd></div></dl></div>` : "")}
    </div><div class="section-gap">
      ${match ? box("Eşleşme", `${scoreRing(match.score, 64)}<p>${esc(match.level)} eşleşme · ${match.factors.map((f) => `${esc(f.label)}: ${f.points}/${f.max}`).join(", ")}</p>`) : ""}
      ${box("İlan bilgileri", `<dl class="info-grid"><div><dt>Başlık</dt><dd>${esc(posting?.title ?? "—")}</dd></div><div><dt>Dönem</dt><dd>${esc(posting?.period ?? "—")}</dd></div><div><dt>Çalışma şekli</dt><dd>${esc(WORK_MODES[posting?.work_mode] ?? "—")}</dd></div><div><dt>Son başvuru</dt><dd>${formatDate(posting?.deadline)}</dd></div></dl>`)}
      ${application.company_note ? box("İşletme notu", `<div class="report-note" style="margin-top:0">${esc(application.company_note)}</div>`, "Adaya iletilen son not") : ""}
      ${box(final ? "Değerlendirme tamamlandı" : "Aday değerlendirmesi", final ? alert("Bu başvuru kapanmıştır. Durum değişikliği yapılamaz.", "info") : `<form method="post" action="/isletme/basvurular/durum" class="stack-sm">
        <input type="hidden" name="application_id" value="${application.id}">
        ${field({ label: "Yeni durum", name: "next_status", type: "select", required: true, options: nextOptions })}
        ${field({ label: "Mülakat tarihi", name: "interview_at", type: "datetime-local", value: application.interview_at ? String(application.interview_at).slice(0, 16) : "", hint: "Yalnızca mülakat davetinde kullanılır" })}
        ${field({ label: "Adaya not / ret gerekçesi", name: "company_note", rows: 4, value: application.company_note ?? "", hint: "Öğrenciye bildirim ve başvuru altında gösterilir. Ret kararında gerekçe zorunludur." })}
        <button type="submit" class="btn btn-primary btn-block">${icon("check", 16)} Değerlendirmeyi Kaydet</button>
      </form>`, final ? "Bu başvuru süreci kapandı" : "Durum güncellemesi öğrenciye bildirilir")}
    </div></div>
  </div>`;
}

export async function companyInterns(user, params) {
  const company = await getCompanyByUserId(user.id);
  if (!company) return alert("İşletme bulunamadı.", "danger");
  const placements = await getCompanyPlacements(company.id);
  const details = await Promise.all(placements.map(async (placement) => ({
    placement,
    reports: await getReportsForPlacement(placement.id),
    evals: await getEvaluations(placement.id),
  })));
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "Stajyer Yönetimi", title: "Stajyerler ve değerlendirme", description: "Haftalık defter kayıtlarını ve dönem sonu performans değerlendirmelerini yönetin." })}
    ${flash(params)}
    ${details.length ? `<div class="stack">${details.map(({ placement, reports, evals }) => {
      const ev = evals.find((x) => x.evaluator === "isletme");
      return `<div class="report-item"><div class="report-head"><div class="row" style="gap:11px">${companyMark(placement.student_name, placement.company_logo, 40)}<div><h4>${esc(placement.student_name)}</h4><p>${esc(placement.posting_title)} · ${esc(placement.student_program)}</p></div></div>${statusBadge("placement", placement.status)}</div>
        <div class="ribbon" style="margin-top:12px"><span><strong>Dönem:</strong> ${formatDate(placement.start_date)} — ${formatDate(placement.end_date)}</span><span><strong>Rapor:</strong> ${reports.length} kayıt</span></div>
        <form method="post" action="/isletme/degerlendirme" class="form-grid" style="margin-top:14px">
          <input type="hidden" name="placement_id" value="${placement.id}">
          ${["punctuality", "quality", "learning", "communication"].map((k) => field({ label: ({ punctuality: "Devam ve disiplin", quality: "İş kalitesi", learning: "Öğrenme isteği", communication: "İletişim ve ekip" })[k], name: k, type: "number", required: true, value: ev?.[k] ?? 5, extra: 'min="1" max="5"' })).join("")}
          ${field({ label: "Yorum", name: "comment", rows: 2, value: ev?.comment ?? "" })}
          <div style="align-self:end">${field({ label: "İstihdam", name: "employed", type: "select", value: placement.employed ? "1" : "0", options: [{ value: "0", label: "Hayır" }, { value: "1", label: "Evet" }] })}</div>
          <div style="align-self:end"><button type="submit" class="btn btn-primary">${icon("check", 16)} Değerlendirmeyi Kaydet</button></div>
        </form>
      </div>`;
    }).join("")}</div>` : emptyState("users", "Stajyer kaydı yok", "Yerleştirmeler komisyon onayından sonra burada görünür.")}
  </div>`;
}

export async function companyProfile(user, params) {
  const company = await getCompanyByUserId(user.id);
  if (!company) return alert("İşletme profili bulunamadı.", "danger");
  return `<div class="section-gap">
    ${pageHeader({ eyebrow: "İşletme Profili", title: esc(company.name), description: "İletişim ve adres bilgilerinizi güncel tutun." })}
    ${flash(params)}
    ${box("Bilgiler", `<form method="post" action="/isletme/profil" class="stack">
      <div class="form-grid">${field({ label: "İşletme adı", name: "name", required: true, value: company.name })}${field({ label: "Yetkili ad soyad", name: "contact_name", required: true, value: company.contact_name })}</div>
      <div class="form-grid">${field({ label: "Sektör", name: "sector", type: "select", required: true, value: company.sector, options: SEKTORLER })}${field({ label: "Telefon", name: "phone", value: company.phone ?? "" })}</div>
      <div class="form-grid">${field({ label: "Vergi no", name: "tax_no", value: company.tax_no ?? "" })}${field({ label: "İlçe", name: "district", value: company.district ?? "Devrek" })}</div>
      ${field({ label: "Adres", name: "address", required: true, value: company.address ?? "", hint: "Stajyerin işe başlayacağı açık adres" })}
      ${field({ label: "Web sitesi", name: "website", value: company.website ?? "" })}
      ${field({ label: "İşletme hakkında", name: "about", rows: 4, value: company.about ?? "" })}
      <div>${field({ label: "İşletme büyüklüğü", name: "size", type: "select", value: company.size, options: ["Küçük Ölçekli", "Orta Ölçekli", "Büyük Ölçekli"] })}</div>
      <div>${alert(company.verified === "onaylandi" ? "TSO sicil doğrulamanız tamamlandı." : "TSO sicil doğrulamanız bekliyor.", company.verified === "onaylandi" ? "success" : "warning")}</div>
      <div>${formButton("Bilgileri Kaydet", "primary", "check")}</div>
    </form>`)}
  </div>`;
}
