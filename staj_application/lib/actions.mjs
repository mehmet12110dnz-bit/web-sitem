import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { query, one, execute } from "./db.mjs";
import { sessionCookie, clearCookie, login, getSessionUser } from "./auth.mjs";
import { recordContractAcceptance } from "./contracts.mjs";
import { getStudentByUserId, getCompanyByUserId, getPostingWithCompany, getApplicationById, getStudentById } from "./queries.mjs";
import { hashPassword } from "./password.mjs";
import { addDaysISO, todayISO } from "./utils.mjs";

const s = (f, k) => String(f[k] ?? "").trim();
const arr = (f, k) => (Array.isArray(f[k]) ? f[k] : f[k] ? [f[k]] : []).map((v) => String(v).trim()).filter(Boolean);
const num = (f, k, fallback = 0) => { const n = Number(f[k]); return Number.isFinite(n) ? n : fallback; };
const withQuery = (p, k, v) => `${p}${p.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;
const redirect = (location, cookie = null) => ({ status: 303, location, cookie });
const done = (p, msg, cookie = null) => redirect(withQuery(p, "ok", msg), cookie);
const fail = (p, msg) => { throw { redirect: redirect(withQuery(p, "err", msg)) }; };

async function push(userId, title, message, link = "/bildirimler") {
  await execute("INSERT INTO notifications (user_id, title, message, link) VALUES ($1, $2, $3, $4)", [userId, title, message, link]);
}
async function notifyRole(role, title, message, link) {
  const users = await query("SELECT id FROM users WHERE role = $1", [role]);
  for (const u of users) await push(u.id, title, message, link);
}
async function notifyCompany(companyId, title, message, link) {
  const row = await one("SELECT user_id FROM companies WHERE id = $1", [companyId]);
  if (row) await push(row.user_id, title, message, link);
}

async function saveCv(file, back) {
  if (!file || !file.buffer?.length) fail(back, "Başvuru için özgeçmiş (CV) dosyası yüklemelisiniz.");
  if (file.buffer.length > 5 * 1024 * 1024) fail(back, "CV dosyası en fazla 5 MB olabilir.");
  const original = String(file.filename || "ozgecmis.pdf").replace(/[^\w.\-çğıöşüÇĞİÖŞÜ ]/g, "_").slice(0, 120);
  const ext = path.extname(original).toLowerCase();
  if (![".pdf", ".doc", ".docx"].includes(ext)) fail(back, "CV yalnızca PDF, DOC veya DOCX formatında olabilir.");
  const dir = path.join(process.cwd(), "data", "uploads");
  await fs.mkdir(dir, { recursive: true });
  const savedName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  await fs.writeFile(path.join(dir, savedName), file.buffer);
  return { original, savedName, dir };
}

export async function handlePost(urlPath, fields, files, user, req) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ?? req.socket?.remoteAddress ?? null;
  const ua = req.headers["user-agent"] ?? null;

  if (urlPath === "/cikis") return redirect("/", clearCookie());

  if (urlPath === "/giris") {
    if (user) return redirect("/");
    const row = await login(s(fields, "email"), s(fields, "password"));
    if (!row) return redirect(withQuery(withQuery("/giris", "err", "E-posta adresi veya şifre hatalı."), "email", s(fields, "email")));
    const home = { student: "/ogrenci", company: "/isletme", commission: "/komisyon", tso: "/tso", admin: "/admin" }[row.role] ?? "/";
    return redirect(home, sessionCookie(row.id, row.role));
  }

  if (urlPath === "/kayit") {
    const role = s(fields, "role");
    const email = s(fields, "email").toLowerCase();
    const password = s(fields, "password");
    const name = s(fields, "name") || s(fields, "contact_name");
    const back = `/kayit?rol=${role === "company" ? "isletme" : "ogrenci"}`;
    if (!email || !password || !name) return fail(back, "Ad, e-posta ve şifre alanları zorunludur.");
    if (password.length < 6) return fail(back, "Şifre en az 6 karakter olmalıdır.");
    if (!fields.contract) return fail(back, "Devam etmek için KVKK aydınlatma metnini ve staj sözleşmesini kabul etmelisiniz.");
    const existing = await one("SELECT id FROM users WHERE lower(email) = lower($1)", [email]);
    if (existing) return fail(back, "Bu e-posta adresi ile daha önce kayıt oluşturulmuş.");

    if (role === "student") {
      const studentNo = s(fields, "student_no");
      const program = s(fields, "program");
      const classYear = num(fields, "class_year");
      if (!studentNo || !program) return fail(back, "Öğrenci numarası ve program seçimi zorunludur.");
      if (![1, 2, 3, 4].includes(classYear)) return fail(back, "Sınıf seçimi zorunludur.");
      const result = await execute("INSERT INTO users (email, password, role, name) VALUES ($1, $2, 'student', $3) RETURNING id", [email, hashPassword(password), name]);
      const userId = result.rows[0].id;
      await execute("INSERT INTO students (user_id, student_no, class_year, program, department, kvkk_consent, profile_completion) VALUES ($1, $2, $3, $4, $4, 1, 30)", [userId, studentNo, classYear, program, program]);
      await recordContractAcceptance(userId, "kvkk", ip, ua);
      await recordContractAcceptance(userId, "staj", ip, ua);
      await notifyRole("commission", "Yeni öğrenci kaydı", `${name} (${studentNo}) platforma kayıt oldu.`, "/komisyon");
      return done("/ogrenci/profil", "Kaydınız oluşturuldu. Profilinizi tamamlayarak başvurulara başlayabilirsiniz.", sessionCookie(userId, "student"));
    }

    if (role === "company") {
      const companyName = s(fields, "company_name");
      const sector = s(fields, "sector");
      const registryNo = s(fields, "registry_no");
      const address = s(fields, "address");
      if (!companyName || !sector || !registryNo || !address) return fail(back, "İşletme adı, sektör, TSO sicil numarası ve adres zorunludur.");
      const existingCompany = await one("SELECT id FROM companies WHERE lower(registry_no) = lower($1)", [registryNo]);
      if (existingCompany) return fail(back, "Bu TSO sicil numarası ile kayıtlı bir işletme bulunuyor.");
      const result = await execute("INSERT INTO users (email, password, role, name) VALUES ($1, $2, 'company', $3) RETURNING id", [email, hashPassword(password), name]);
      const userId = result.rows[0].id;
      const cr = await execute("INSERT INTO companies (user_id, name, sector, registry_no, contact_name, phone, address) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id", [userId, companyName, sector, registryNo, name, s(fields, "phone"), address]);
      const companyId = cr.rows[0].id;
      await recordContractAcceptance(userId, "kvkk", ip, ua);
      await recordContractAcceptance(userId, "staj", ip, ua);
      await notifyRole("tso", "Yeni işletme kaydı", `${companyName} (${registryNo}) TSO sicil doğrulaması için başvurdu.`, "/tso/isletmeler");
      await push(userId, "Kaydınız alındı", "İşletme kaydınız Devrek TSO üye sicil doğrulamasına iletildi.", "/isletme");
      return done("/isletme", "İşletme kaydınız alındı. TSO sicil doğrulaması sonrası ilan oluşturabilirsiniz.", sessionCookie(userId, "company"));
    }
    return fail(back, "Geçersiz kayıt türü.");
  }

  if (urlPath === "/sifre-sifirla") {
    const email = s(fields, "email").toLowerCase();
    if (!s(fields, "password")) {
      if (!email) return fail("/sifre-sifirla", "E-posta adresinizi girin.");
      const row = await one("SELECT id FROM users WHERE lower(email) = lower($1)", [email]);
      if (!row) return fail("/sifre-sifirla", "Bu e-posta adresi ile kayıtlı bir hesap bulunamadı.");
      return redirect(withQuery(withQuery("/sifre-sifirla", "email", email), "ok", "E-posta adresiniz kayıtlı. Yeni şifrenizi aşağıdan belirleyebilirsiniz."));
    }
    const password = s(fields, "password");
    const back = `/sifre-sifirla?email=${encodeURIComponent(email)}`;
    if (password.length < 6) return fail(back, "Yeni şifre en az 6 karakter olmalıdır.");
    if (s(fields, "password_confirm") && password !== s(fields, "password_confirm")) return fail(back, "Şifreler birbiriyle uyuşmuyor.");
    const row = await one("SELECT id FROM users WHERE lower(email) = lower($1)", [email]);
    if (!row) return fail("/sifre-sifirla", "Bu e-posta adresi ile kayıtlı bir hesap bulunamadı.");
    await execute("UPDATE users SET password = $1 WHERE id = $2", [hashPassword(password), row.id]);
    return done("/giris", "Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.");
  }

  if (!user) return redirect("/giris");

  if (urlPath === "/bildirimler/okundu") {
    await execute("UPDATE notifications SET is_read = 1 WHERE user_id = $1", [user.id]);
    return done("/bildirimler", "Bildirimler okundu olarak işaretlendi.");
  }

  /* ============ STUDENT ============ */
  if (urlPath === "/basvuru") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    if (!student) return fail("/ogrenci/ilanlar", "Öğrenci profili bulunamadı.");
    const postingId = num(fields, "posting_id");
    const posting = await getPostingWithCompany(postingId);
    if (!posting || posting.status !== "yayinda") return fail("/ogrenci/ilanlar", "İlan başvuruya açık değil.");
    const today = todayISO();
    if (posting.apply_start && today < posting.apply_start) return fail(`/ogrenci/ilanlar/${postingId}`, "Bu ilanın başvuru dönemi henüz başlamadı.");
    if (posting.deadline && today > posting.deadline) return fail(`/ogrenci/ilanlar/${postingId}`, "Bu ilanın başvuru süresi doldu; başvurular otomatik olarak kapatıldı.");
    const existing = await one("SELECT id FROM applications WHERE posting_id = $1 AND student_id = $2", [postingId, student.id]);
    if (existing) return fail("/ogrenci/basvurular", "Bu ilana daha önce başvuru yaptınız.");
    const accepted = (await one("SELECT COUNT(*) AS c FROM applications WHERE posting_id = $1 AND status = 'kabul'", [postingId]))?.c ?? 0;
    if (accepted >= posting.quota) return fail("/ogrenci/ilanlar", "İlan kontenjanı doldu.");
    const cv = await saveCv(files.cv, `/ogrenci/ilanlar/${postingId}`);
    await execute("INSERT INTO applications (posting_id, student_id, cover_letter, cv_filename, cv_path) VALUES ($1, $2, '', $3, $4)", [postingId, student.id, cv.original, cv.savedName]);
    await notifyCompany(posting.company_id, "Yeni staj başvurusu", `${user.name}, "${posting.title}" ilanına CV'siyle başvurdu.`, "/isletme/basvurular");
    return done("/ogrenci/basvurular", "CV'niz işletmeye iletildi. Süreci Başvurularım ekranından takip edebilirsiniz.");
  }

  if (urlPath === "/basvuru/duzenle") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    const applicationId = num(fields, "application_id");
    const application = await getApplicationById(applicationId);
    if (!student || !application || application.student_id !== student.id) return fail("/ogrenci/basvurular", "Başvuru bulunamadı.");
    if (!["gonderildi", "inceleniyor"].includes(application.status)) return fail("/ogrenci/basvurular", "Bu aşamadaki başvuru düzenlenemez.");
    const cv = await saveCv(files.cv, `/ogrenci/basvurular/${applicationId}/duzenle`);
    await execute("UPDATE applications SET cv_filename = $1, cv_path = $2, updated_at = datetime('now') WHERE id = $3", [cv.original, cv.savedName, applicationId]);
    if (application.cv_path) await fs.rm(path.join(cv.dir, path.basename(application.cv_path)), { force: true });
    await notifyCompany(application.company_id, "Başvuru CV'si güncellendi", `${user.name}, "${application.posting_title}" başvurusu için yeni bir CV yükledi.`, "/isletme/basvurular");
    return done("/ogrenci/basvurular", "Başvurunuzdaki CV güncellendi ve işletmeye bildirim gönderildi.");
  }

  if (urlPath === "/basvuru/geri-cek") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    const application = await getApplicationById(num(fields, "application_id"));
    if (!student || !application || application.student_id !== student.id) return fail("/ogrenci/basvurular", "Başvuru bulunamadı.");
    if (!["gonderildi", "inceleniyor", "mulakat"].includes(application.status)) return fail("/ogrenci/basvurular", "Bu aşamadaki başvuru geri çekilemez.");
    await execute("UPDATE applications SET status = 'geri_cekildi', updated_at = datetime('now') WHERE id = $1", [application.id]);
    await notifyCompany(application.company_id, "Başvuru geri çekildi", `${user.name}, "${application.posting_title}" başvurusunu geri çekti.`, "/isletme/basvurular");
    return done("/ogrenci/basvurular", "Başvurunuz geri çekildi.");
  }

  if (urlPath === "/basvuru/teklif") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    const application = await getApplicationById(num(fields, "application_id"));
    if (!student || !application || application.student_id !== student.id) return fail("/ogrenci/basvurular", "Başvuru bulunamadı.");
    if (application.status !== "teklif") return fail("/ogrenci/basvurular", "Kabul edilecek teklif bulunamadı.");
    await execute("UPDATE applications SET status = 'kabul', updated_at = datetime('now') WHERE id = $1", [application.id]);
    await execute("INSERT INTO placements (application_id, student_id, posting_id, company_id) VALUES ($1, $2, $3, $4)", [application.id, student.id, application.posting_id, application.company_id]);
    await notifyCompany(application.company_id, "Teklif kabul edildi", `${user.name}, "${application.posting_title}" teklifini kabul etti.`, "/isletme/basvurular");
    await notifyRole("commission", "Yeni yerleştirme onayı bekliyor", `${user.name} - ${application.company_name} yerleştirmesi komisyon onayına gönderildi.`, "/komisyon/yerlesimler");
    return done("/ogrenci/basvurular", "Teklifi kabul ettiniz. Yerleştirme komisyon onayına gönderildi.");
  }

  if (urlPath === "/defter") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    const placementId = num(fields, "placement_id");
    const placement = await one("SELECT * FROM placements WHERE id = $1 AND student_id = $2", [placementId, student?.id]);
    if (!placement) return fail("/ogrenci/defter", "Aktif staj yerleştirmesi bulunamadı.");
    const weekNo = num(fields, "week_no");
    const title = s(fields, "title");
    const content = s(fields, "content");
    if (!weekNo || !title || !content) return fail("/ogrenci/defter", "Hafta no, başlık ve içerik zorunludur.");
    const exists = await one("SELECT id FROM weekly_reports WHERE placement_id = $1 AND week_no = $2", [placementId, weekNo]);
    if (exists) return fail("/ogrenci/defter", `${weekNo}. hafta için zaten bir rapor var.`);
    await execute("INSERT INTO weekly_reports (placement_id, week_no, title, content, hours) VALUES ($1, $2, $3, $4, $5)", [placementId, weekNo, title, content, Math.max(1, num(fields, "hours", 40))]);
    return done("/ogrenci/defter", `${weekNo}. hafta raporunuz gönderildi.`);
  }

  if (urlPath === "/ogrenci/profil") {
    if (user.role !== "student") return redirect("/");
    const student = await getStudentByUserId(user.id);
    if (!student) return fail("/ogrenci/profil", "Öğrenci profili bulunamadı.");
    const name = s(fields, "name") || user.name;
    const gpa = Math.max(0, Math.min(4, num(fields, "gpa", student.gpa)));
    const classYear = [1, 2, 3, 4].includes(num(fields, "class_year")) ? num(fields, "class_year") : student.class_year;
    const skills = arr(fields, "skills");
    const certificates = arr(fields, "certificates");
    const interests = arr(fields, "interests");
    const about = s(fields, "about");
    const linkedin = s(fields, "linkedin");
    const phone = s(fields, "phone");
    const names = arr(fields, "language_names");
    const levels = arr(fields, "language_levels");
    const languages = names.map((n, i) => ({ name: n, level: levels[i] ?? "Orta" }));
    const checks = [Boolean(student.student_no), Boolean(student.program), gpa > 0, Boolean(phone), skills.length >= 3, languages.length >= 1, certificates.length >= 1, Boolean(about), Boolean(linkedin)];
    const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    await execute("UPDATE users SET name = $1 WHERE id = $2", [name, user.id]);
    await execute(`UPDATE students SET class_year = $1, gpa = $2, phone = $3, skills = $4, languages = $5, certificates = $6, interests = $7, about = $8, linkedin = $9, kvkk_consent = 1, profile_completion = $10 WHERE id = $11`,
      [classYear, gpa, phone, JSON.stringify(skills), JSON.stringify(languages), JSON.stringify(certificates), JSON.stringify(interests), about, linkedin, completion, student.id]);
    return done("/ogrenci/profil", "Profil bilgileriniz güncellendi.");
  }

  /* ============ COMPANY ============ */
  if (urlPath === "/isletme/profil") {
    if (user.role !== "company") return redirect("/");
    const company = await getCompanyByUserId(user.id);
    if (!company) return fail("/isletme/profil", "İşletme bulunamadı.");
    await execute(`UPDATE companies SET name = $1, contact_name = $2, sector = $3, phone = $4, tax_no = $5, district = $6, address = $7, website = $8, about = $9, size = $10 WHERE id = $11`,
      [s(fields, "name"), s(fields, "contact_name"), s(fields, "sector"), s(fields, "phone"), s(fields, "tax_no"), s(fields, "district"), s(fields, "address"), s(fields, "website"), s(fields, "about"), s(fields, "size"), company.id]);
    return done("/isletme/profil", "İşletme bilgileriniz güncellendi.");
  }

  if (urlPath === "/isletme/ilanlar/yeni" || urlPath === "/isletme/ilanlar/guncelle") {
    if (user.role !== "company") return redirect("/");
    const company = await getCompanyByUserId(user.id);
    if (!company) return fail("/isletme/ilanlar", "İşletme bulunamadı.");
    if (company.verified !== "onaylandi") return fail("/isletme/ilanlar", "İlan oluşturmak için Devrek TSO sicil doğrulaması gerekir.");
    const editing = urlPath.endsWith("guncelle");
    const postingId = num(fields, "posting_id");
    if (editing) {
      const existing = await getPostingWithCompany(postingId);
      if (!existing || existing.company_id !== company.id) return fail("/isletme/ilanlar", "İlan bulunamadı.");
    }
    const title = s(fields, "title");
    const department = s(fields, "department");
    const description = s(fields, "description");
    if (!title || !department || !description) return fail("/isletme/ilanlar/yeni", "İlan başlığı, bölüm ve açıklama zorunludur.");
    const applyStart = s(fields, "apply_start") || todayISO();
    const deadline = s(fields, "deadline") || addDaysISO(todayISO(), 30);
    if (applyStart > deadline) return fail("/isletme/ilanlar/yeni", "Başvuru başlangıç tarihi bitiş tarihinden önce olmalıdır.");
    const workMode = s(fields, "work_mode") || "ofis";
    if (!["ofis", "hibrit", "uzaktan"].includes(workMode)) return fail("/isletme/ilanlar/yeni", "Geçersiz çalışma şekli.");
    const values = [title, department, description, s(fields, "requirements"), Math.max(1, num(fields, "quota", 1)), s(fields, "period") || "2026-2027 Bahar", JSON.stringify(arr(fields, "skills")), JSON.stringify(arr(fields, "benefits")), s(fields, "wage"), applyStart, deadline, workMode];
    if (editing) {
      await execute(`UPDATE postings SET title = $1, department = $2, description = $3, requirements = $4, quota = $5, period = $6, skills = $7, benefits = $8, wage = $9, apply_start = $10, deadline = $11, work_mode = $12, status = 'onay_bekliyor' WHERE id = $13`, [...values, postingId]);
      await notifyRole("commission", "İlan güncellendi", `${company.name} tarafından güncellenen "${title}" ilanı yeniden onay bekliyor.`, "/komisyon/ilanlar");
      return done("/isletme/ilanlar", "İlan güncellendi ve yeniden komisyon onayına gönderildi.");
    }
    await execute(`INSERT INTO postings (company_id, title, department, description, requirements, quota, period, skills, benefits, wage, apply_start, deadline, work_mode, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'onay_bekliyor')`, [company.id, ...values]);
    await notifyRole("commission", "Yeni ilan onayı bekliyor", `${company.name} yeni bir staj ilanı oluşturdu: ${title}.`, "/komisyon/ilanlar");
    return done("/isletme/ilanlar", "İlanınız staj komisyonunun onayına gönderildi.");
  }

  if (["/isletme/ilanlar/kapat", "/isletme/ilanlar/geri-al", "/isletme/ilanlar/sil"].includes(urlPath)) {
    if (user.role !== "company") return redirect("/");
    const company = await getCompanyByUserId(user.id);
    const postingId = num(fields, "posting_id");
    const posting = await one("SELECT id, title FROM postings WHERE id = $1 AND company_id = $2", [postingId, company?.id]);
    if (!posting) return fail("/isletme/ilanlar", "İlan bulunamadı.");
    if (urlPath.endsWith("sil")) await execute("DELETE FROM postings WHERE id = $1", [postingId]);
    else await execute("UPDATE postings SET status = $1 WHERE id = $2", [urlPath.endsWith("kapat") ? "kapandi" : "taslak", postingId]);
    const msg = urlPath.endsWith("sil") ? "İlan silindi." : urlPath.endsWith("kapat") ? "İlan kapatıldı." : "İlan geri alındı ve taslağa çevrildi.";
    return done("/isletme/ilanlar", msg);
  }

  if (urlPath === "/isletme/basvurular/durum") {
    if (user.role !== "company") return redirect("/");
    const company = await getCompanyByUserId(user.id);
    const application = await getApplicationById(num(fields, "application_id"));
    if (!company || !application || application.company_id !== company.id) return fail("/isletme/basvurular", "Başvuru bulunamadı.");
    const next = s(fields, "next_status");
    const note = s(fields, "company_note");
    if (!["inceleniyor", "mulakat", "teklif", "reddedildi"].includes(next)) return fail("/isletme/basvurular", "Geçersiz durum.");
    if (["kabul", "geri_cekildi"].includes(application.status)) return fail("/isletme/basvurular", "Kesinleşmiş başvuruların durumu değiştirilemez.");
    if (next === "reddedildi" && !note) return fail(`/isletme/basvurular/${application.id}`, "Başvuruyu reddederken öğrenciye iletilecek gerekçeyi yazmalısınız.");
    await execute("UPDATE applications SET status = $1, company_note = $2, interview_at = $3, updated_at = datetime('now') WHERE id = $4",
      [next, note || application.company_note, next === "mulakat" ? s(fields, "interview_at") || null : application.interview_at, application.id]);
    const student = await getStudentById(application.student_id);
    if (student) {
      const titles = { inceleniyor: "Başvurunuz inceleniyor", mulakat: "Mülakat davetiniz var", teklif: "Staj teklifi aldınız", reddedildi: "Başvurunuz reddedildi" };
      const messages = {
        inceleniyor: `${company.name}, "${application.posting_title}" başvurunuzu incelemeye aldı.`,
        mulakat: `${company.name}, "${application.posting_title}" başvurunuz için sizi mülakata davet etti.`,
        teklif: `${company.name}, "${application.posting_title}" için size staj teklifi verdi.`,
        reddedildi: `${company.name}, "${application.posting_title}" başvurunuzu reddetti.`,
      };
      await push(student.user_id, titles[next] ?? "Başvuru güncellendi", `${messages[next] ?? ""}${note ? ` Not: ${note}` : ""}`, "/ogrenci/basvurular");
    }
    return done("/isletme/basvurular", "Aday değerlendirmesi güncellendi ve öğrenciye bildirim gönderildi.");
  }

  if (urlPath === "/isletme/degerlendirme") {
    if (user.role !== "company") return redirect("/");
    const company = await getCompanyByUserId(user.id);
    const placementId = num(fields, "placement_id");
    const placement = await one("SELECT pl.* FROM placements pl WHERE pl.id = $1 AND pl.company_id = $2", [placementId, company?.id]);
    if (!placement) return fail("/isletme/stajyerler", "Yerleştirme bulunamadı.");
    await execute(`INSERT INTO evaluations (placement_id, evaluator, punctuality, quality, learning, communication, comment) VALUES ($1, 'isletme', $2, $3, $4, $5, $6)
      ON CONFLICT (placement_id, evaluator) DO UPDATE SET punctuality = excluded.punctuality, quality = excluded.quality, learning = excluded.learning, communication = excluded.communication, comment = excluded.comment`,
      [placementId, num(fields, "punctuality", 5), num(fields, "quality", 5), num(fields, "learning", 5), num(fields, "communication", 5), s(fields, "comment")]);
    if (fields.employed !== undefined) await execute("UPDATE placements SET employed = $1 WHERE id = $2", [num(fields, "employed", 0), placementId]);
    return done("/isletme/stajyerler", "Değerlendirme kaydedildi.");
  }

  /* ============ COMMISSION ============ */
  if (user.role === "commission" && urlPath.startsWith("/komisyon/")) {
    if (urlPath === "/komisyon/ilanlar/onayla") {
      await execute("UPDATE postings SET status = 'yayinda', approved_at = datetime('now') WHERE id = $1", [num(fields, "posting_id")]);
      await notifyCompany(num(fields, "posting_id"), "İlanınız yayına alındı", "Staj ilanınız komisyon onayından geçti ve öğrencilere açıldı.", "/isletme/ilanlar");
      return done("/komisyon/ilanlar", "İlan akademik kriterlere uygun bulunarak yayına alındı.");
    }
    if (urlPath === "/komisyon/ilanlar/reddet") {
      const note = s(fields, "note");
      if (!note) return fail("/komisyon/ilanlar", "Red gerekçesi zorunludur.");
      const postingId = num(fields, "posting_id");
      await execute("UPDATE postings SET status = 'reddedildi', commission_note = $1 WHERE id = $2", [note, postingId]);
      await notifyCompany(postingId, "İlanınız onaylanmadı", `İlanınız için komisyon gerekçesi: ${note}`, "/isletme/ilanlar");
      return done("/komisyon/ilanlar", "İlan reddedildi ve işletmeye gerekçe bildirildi.");
    }
    if (urlPath === "/komisyon/yerlesimler/onayla") {
      const id = num(fields, "placement_id");
      await execute("UPDATE placements SET advisor = $1, start_date = $2, end_date = $3, status = 'onaylandi', updated_at = datetime('now') WHERE id = $4",
        [s(fields, "advisor"), s(fields, "start_date") || todayISO(), s(fields, "end_date") || addDaysISO(todayISO(), 30), id]);
      const pl = await one("SELECT student_id FROM placements WHERE id = $1", [id]);
      const st = await getStudentById(pl?.student_id);
      if (st) await push(st.user_id, "Yerleştirmeniz onaylandı", "Staj yerleştirmeniz komisyon tarafından onaylandı; SGK bildirgesi bekleniyor.", "/ogrenci/defter");
      return done("/komisyon/yerlesimler", "Yerleştirme onaylandı.");
    }
    if (urlPath === "/komisyon/yerlesimler/sgk") {
      const id = num(fields, "placement_id");
      await execute("UPDATE placements SET sgk_ref = $1, sgk_date = datetime('now'), status = 'sgk_tamam', updated_at = datetime('now') WHERE id = $2", [s(fields, "sgk_ref"), id]);
      const pl = await one("SELECT student_id FROM placements WHERE id = $1", [id]);
      const st = await getStudentById(pl?.student_id);
      if (st) await push(st.user_id, "SGK işleminiz tamamlandı", "Staj işe giriş bildirgesi işlendi. Dijital staj defteriniz açıldı.", "/ogrenci/defter");
      return done("/komisyon/yerlesimler", "SGK girişi tamamlandı.");
    }
    if (urlPath === "/komisyon/yerlesimler/tamamla") {
      await execute("UPDATE placements SET status = 'tamamlandi', updated_at = datetime('now') WHERE id = $1", [num(fields, "placement_id")]);
      return done("/komisyon/yerlesimler", "Staj tamamlandı olarak işaretlendi.");
    }
    if (urlPath === "/komisyon/defter/karar") {
      const decision = s(fields, "decision");
      const reportId = num(fields, "report_id");
      if (!["onaylandi", "revizyon"].includes(decision)) return fail("/komisyon/defter", "Geçersiz karar.");
      const report = await one("SELECT r.*, s.user_id AS student_user FROM weekly_reports r JOIN placements pl ON pl.id = r.placement_id JOIN students s ON s.id = pl.student_id WHERE r.id = $1", [reportId]);
      if (!report) return fail("/komisyon/defter", "Rapor bulunamadı.");
      await execute("UPDATE weekly_reports SET status = $1, advisor_note = $2 WHERE id = $3", [decision, s(fields, "note"), reportId]);
      await push(report.student_user, decision === "onaylandi" ? "Staj raporunuz onaylandı" : "Staj raporunuz için revizyon istendi", `${report.week_no}. hafta staj raporunuz için danışman kararı: ${decision}.`, "/ogrenci/defter");
      return done("/komisyon/defter", decision === "onaylandi" ? "Rapor onaylandı." : "Rapor revizyona gönderildi.");
    }
  }

  /* ============ TSO ============ */
  if (urlPath === "/tso/isletmeler/karar" && user.role === "tso") {
    const companyId = num(fields, "company_id");
    const decision = s(fields, "decision");
    const reason = s(fields, "reason");
    if (!["onaylandi", "reddedildi"].includes(decision)) return fail("/tso/isletmeler", "Geçersiz karar.");
    if (decision === "reddedildi" && !reason) return fail("/tso/isletmeler", "Ret için gerekçe zorunludur.");
    const company = await one("SELECT * FROM companies WHERE id = $1", [companyId]);
    if (!company) return fail("/tso/isletmeler", "İşletme bulunamadı.");
    await execute("UPDATE companies SET verified = $1, verified_at = datetime('now'), reject_reason = $2 WHERE id = $3", [decision, decision === "reddedildi" ? reason : null, companyId]);
    await push(company.user_id, decision === "onaylandi" ? "TSO üye sicil doğrulaması tamamlandı" : "TSO sicil doğrulaması olumsuz",
      decision === "onaylandi" ? "İşletmeniz Devrek TSO üye sicil doğrulamasından geçti. Artık staj ilanı oluşturabilirsiniz." : `İşletme doğrulamanız reddedildi. Gerekçe: ${reason}`, "/isletme");
    return done("/tso/isletmeler", decision === "onaylandi" ? "İşletme doğrulandı." : "İşletme doğrulaması reddedildi.");
  }

  /* ============ ADMIN ============ */
  if (user.role === "admin" && urlPath.startsWith("/admin/")) {
    if (urlPath === "/admin/users/rol") {
      const role = s(fields, "role");
      if (!["student", "company", "commission", "tso", "admin"].includes(role)) return fail("/admin/users", "Geçersiz rol.");
      await execute("UPDATE users SET role = $1 WHERE id = $2", [role, num(fields, "id")]);
      return done("/admin/users", "Kullanıcı rolü güncellendi.");
    }
    if (urlPath === "/admin/users/sil") {
      await execute("DELETE FROM users WHERE id = $1", [num(fields, "id")]);
      return done("/admin/users", "Kullanıcı silindi.");
    }
    if (urlPath === "/admin/companies/durum") {
      const verified = s(fields, "verified");
      const id = num(fields, "id");
      if (!["beklemede", "onaylandi", "reddedildi"].includes(verified)) return fail("/admin/companies", "Geçersiz durum.");
      await execute("UPDATE companies SET verified = $1, verified_at = datetime('now') WHERE id = $2", [verified, id]);
      if (verified === "reddedildi") {
        const c = await one("SELECT user_id, name FROM companies WHERE id = $1", [id]);
        if (c) await push(c.user_id, "İşletme doğrulaması reddedildi", `${c.name} için yönetim tarafından sicil doğrulaması reddedildi.`, "/isletme");
      }
      return done("/admin/companies", "İşletme doğrulama durumu güncellendi.");
    }
    if (urlPath === "/admin/companies/sil") {
      await execute("DELETE FROM companies WHERE id = $1", [num(fields, "id")]);
      return done("/admin/companies", "İşletme silindi.");
    }
    if (urlPath === "/admin/postings/durum") {
      const status = s(fields, "status");
      const id = num(fields, "id");
      if (!["taslak", "onay_bekliyor", "yayinda", "reddedildi", "kapandi"].includes(status)) return fail("/admin/postings", "Geçersiz durum.");
      const posting = await one("SELECT title FROM postings WHERE id = $1", [id]);
      await execute("UPDATE postings SET status = $1 WHERE id = $2", [status, id]);
      if (posting && ["reddedildi", "kapandi"].includes(status)) {
        const applicants = await query("SELECT u.id AS user_id FROM applications a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id WHERE a.posting_id = $1", [id]);
        for (const a of applicants) await push(a.user_id, status === "reddedildi" ? "Başvurunuz reddedildi" : "İlan kapatıldı", `"${posting.title}" ilanı yönetim tarafından ${status === "reddedildi" ? "reddedildi" : "kapatıldı"}.`, "/ogrenci/basvurular");
      }
      return done("/admin/postings", "İlan durumu güncellendi.");
    }
    if (urlPath === "/admin/postings/sil") {
      await execute("DELETE FROM postings WHERE id = $1", [num(fields, "id")]);
      return done("/admin/postings", "İlan silindi.");
    }
    if (urlPath === "/admin/basvurular/sil") {
      const id = num(fields, "id");
      const application = await one("SELECT u.id AS user_id, p.title AS posting_title FROM applications a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id JOIN postings p ON p.id = a.posting_id WHERE a.id = $1", [id]);
      await execute("DELETE FROM applications WHERE id = $1", [id]);
      if (application) await push(application.user_id, "Başvurunuz kaldırıldı", `"${application.posting_title}" ilanına yaptığınız başvuru yönetim tarafından kaldırıldı.`, "/ogrenci/basvurular");
      return done("/admin/applications", "Başvuru silindi.");
    }
    if (urlPath === "/admin/duyuru") {
      const title = s(fields, "title");
      const body = s(fields, "body");
      const audience = s(fields, "audience");
      const targetUserId = num(fields, "target_user_id");
      if (!title || !body) return fail("/admin/announcements", "Duyuru başlığı ve metni zorunludur.");
      if (!["all", "student", "company", "commission", "tso", "user"].includes(audience)) return fail("/admin/announcements", "Geçersiz hedef kitle.");
      if (audience === "user" && !targetUserId) return fail("/admin/announcements", "Özel duyuru için kullanıcı seçin.");
      await execute("INSERT INTO announcements (title, body, audience, target_user_id, created_by) VALUES ($1, $2, $3, $4, $5)", [title, body, audience, audience === "user" ? targetUserId : null, user.id]);
      let targets = [];
      if (audience === "all") targets = await query("SELECT id FROM users");
      else if (audience === "user") targets = await query("SELECT id FROM users WHERE id = $1", [targetUserId]);
      else targets = await query("SELECT id FROM users WHERE role = $1", [audience]);
      for (const t of targets) await push(t.id, `Duyuru: ${title}`, body, "/bildirimler");
      return done("/admin/announcements", `Duyuru oluşturuldu ve ${targets.length} kullanıcıya iletildi.`);
    }
    if (urlPath === "/admin/duyuru/sil") {
      const id = num(fields, "id");
      await execute("DELETE FROM notifications WHERE title = (SELECT 'Duyuru: ' || title FROM announcements WHERE id = $1) AND message = (SELECT body FROM announcements WHERE id = $1)", [id]);
      await execute("DELETE FROM announcements WHERE id = $1", [id]);
      return done("/admin/announcements", "Duyuru silindi.");
    }
  }

  return redirect("/");
}
