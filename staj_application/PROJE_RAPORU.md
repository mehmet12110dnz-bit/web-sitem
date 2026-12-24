# Kariyer Köprüsü — Teknik Geliştirme Raporu

**Proje:** Devrek MYO × Devrek TSO Dijital Staj ve İş Yeri Eğitimi Eşleştirme Platformu  
**Hedef kitle:** Yazılım geliştirme ekibi (baştan geliştirme / yeniden uygulama için)  
**Tarih:** 2026-12-24  
**Mevcut sürüm:** HTML + Node.js + SQLite (harici npm paketi yok)

---

## 1. Proje Özeti ve Amaç

Zonguldak Bülent Ecevit Üniversitesi Devrek MYO öğrencileri ile Devrek Ticaret ve Sanayi Odası (Devrek TSO) üyesi işletmeler arasındaki staj sürecini uçtan uca dijitalleştiren rol tabanlı web platformu.

### Kapsam
- Öğrenci dijital portfolyosu ve akıllı eşleştirme
- İşletme kaydı, TSO sicil doğrulaması, ilan ve başvuru yönetimi
- CV ile başvuru (niyet mektubu yok)
- Staj komisyonu onayları ve SGK işe giriş takibi
- Dijital haftalık staj defteri ve iki taraflı performans değerlendirme
- TSO raporlama paneli
- Admin yönetim paneli (tüm kayıtlar, kullanıcı detayları, sözleşmeler, hedef kitleli duyurular)
- KVKK aydınlatma metni + staj sözleşmesi onayı ve denetim kaydı

### Temel İlkeler
- Türkçe arayüz, gün–ay–yıl tarih düzeni (`22 Aralık 2026`)
- Mobil ve masaüstü uyumlu tek tasarım sistemi
- Gerçek kalıcı veritabanı (demo/seed verisi yok)
- Tüm kullanıcılar gerçek kayıtla oluşur; tek istisna sistem yöneticisidir

---

## 2. Teknoloji Yığını ve Mimari

| Katman | Teknoloji | Açıklama |
|---|---|---|
| Sunucu | Node.js 24 (`node:http`) | Harici framework/ORM yok; yalnızca Node yerel modülleri (`node:sqlite`, `node:crypto`, `node:fs`, `node:http`) |
| Veritabanı | SQLite (`node:sqlite` / `DatabaseSync`) | `data/kariyer-koprusu.db`, WAL modu, `PRAGMA foreign_keys = ON`, `busy_timeout = 15000` |
| Görünüm | Sunucu tarafında üretilen HTML | `lib/views.mjs`, `lib/pages-*.mjs` içinde HTML şablonları; `public/assets/style.css` (4100 satır özel CSS) |
| İstemci | Yok (saf HTML formları) | JavaScript gerekmez; formlar `method="post"` ile çalışır |
| Kimlik | HMAC-SHA256 imzalı `kk_session` çerezi | `HttpOnly`, `SameSite=Lax`, 7 gün |
| Şifre | `scrypt` (16 byte salt, 64 byte hash) | `salt:hash` formatında saklanır |
| Dosya | `data/uploads/` | CV dosyaları (PDF/DOC/DOCX, ≤ 5 MB) |

### Dizin Yapısı
```
kariyer-koprusu/
├── server.mjs              # HTTP sunucusu, statik dosya, GET/POST yönlendirme
├── schema.sql              # SQLite tablo ve index tanımları
├── package.json            # type: module, scripts: dev / start
├── .env.example            # PORT, SESSION_SECRET, SITE_URL
├── data/
│   ├── kariyer-koprusu.db  # Kalıcı veritabanı
│   └── uploads/            # Yüklenen CV dosyaları
├── public/
│   ├── index.html          # Ana sayfa HTML şablonu ({{HEADER_ACTIONS}}, {{STATS_*}} yer tutucuları)
│   └── assets/style.css    # Tüm tasarım sistemi ve responsive kurallar
└── lib/
    ├── db.mjs              # Bağlantı, şema uygulama, kolon migrasyonu, query/one/execute
    ├── auth.mjs            # Oturum, çerez, ensureAdmin, login
    ├── password.mjs        # scrypt hash / doğrulama
    ├── contracts.mjs       # KVKK + staj sözleşmesi metinleri ve onay kaydı
    ├── constants.mjs       # Programlar, sektörler, yetkinlikler, durum etiketleri
    ├── utils.mjs           # formatDate, formatDateTime, todayISO, addDaysISO, daysUntil
    ├── icons.mjs           # SVG ikon yolu haritası
    ├── matching.mjs        # Eşleştirme puanı hesabı
    ├── queries.mjs         # Okuma sorguları ve satır eşleyicileri
    ├── views.mjs           # HTML düzen bileşenleri (layout, sidebar, card, badge, jobCard…)
    ├── actions.mjs         # Tüm POST form işleyicileri
    ├── pages-public.mjs    # Ana sayfa, tanıtım, kayıt, giriş, şifre sıfırlama, bildirimler
    ├── pages-student.mjs   # Öğrenci paneli sayfaları
    ├── pages-company.mjs   # İşletme paneli sayfaları
    └── pages-staff.mjs     # Komisyon, TSO, Admin sayfaları
```

### Çalıştırma
```bash
npm start          # node server.mjs  → http://localhost:3000
npm run dev        # node --watch server.mjs
```
Ortam değişkenleri: `PORT` (varsayılan 3000), `SESSION_SECRET` (varsayılan `devrek-kariyer-koprusu-dev-secret`), `SITE_URL` (sitemap/robots için).

---

## 3. Veritabanı Şeması (`schema.sql`)

Sunucu her açılışta `CREATE TABLE IF NOT EXISTS` çalıştırır; mevcut DB'ye sonradan eklenen kolonlar `lib/db.mjs` içindeki `addMissingColumns()` ile `PRAGMA table_info` + `ALTER TABLE` üzerinden uygulanır.

### 3.1 `users`
| Kolon | Tip | Not |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| email | TEXT UNIQUE NOT NULL | `lower(email)` ile eşleştirilir |
| password | TEXT NOT NULL | `scrypt` hash |
| role | TEXT NOT NULL | CHECK: `student`, `company`, `commission`, `tso`, `admin` |
| name | TEXT NOT NULL | |
| email_verified | INTEGER DEFAULT 1 | Doğrulama kodu akışı kaldırıldığı için her zaman 1 |
| created_at | TEXT DEFAULT datetime('now') | |

### 3.2 `students`
`user_id` UNIQUE FK→users, `student_no`, `department`, `program`, `class_year` (1–4), `gpa` (0–4), `phone`, `skills` (JSON string), `languages` (JSON array), `certificates` (JSON), `interests` (JSON), `about`, `linkedin`, `kvkk_consent`, `profile_completion` (0–100).

### 3.3 `companies`
`user_id` UNIQUE FK→users, `name`, `sector`, `registry_no` (TSO sicil, tekil), `tax_no`, `size`, `district`, `address` (**kayıtta zorunlu**), `contact_name`, `phone`, `website`, `about`, `verified` (`beklemede`/`onaylandi`/`reddedildi`), `verified_at`, `reject_reason`, `logo_color`.

### 3.4 `postings`
`company_id` FK→companies, `title`, `department` (program adı), `description`, `requirements` (aranan nitelikler), `quota`, `period`, `skills` (JSON), `benefits` (JSON), `wage`, `apply_start` (başvuru başlangıç), `deadline` (başvuru bitiş), `work_mode` (`ofis`/`hibrit`/`uzaktan`), `status` (`taslak`/`onay_bekliyor`/`yayinda`/`reddedildi`/`kapandi`), `commission_note`, `created_at`, `approved_at`.

### 3.5 `applications`
`posting_id`, `student_id` (UNIQUE birlikte), `cover_letter` (boş; niyet mektubu kaldırıldı), `cv_filename`, `cv_path` (uploads altındaki dosya adı), `status` (`gonderildi`/`inceleniyor`/`mulakat`/`teklif`/`kabul`/`reddedildi`/`geri_cekildi`), `company_note` (**ret gerekçesi**), `interview_at`, `created_at`, `updated_at`.

### 3.6 `placements`
`application_id` UNIQUE, `student_id`, `posting_id`, `company_id`, `advisor`, `start_date`, `end_date`, `work_days`, `status` (`komisyon_bekliyor`/`onaylandi`/`sgk_tamam`/`tamamlandi`/`iptal`), `form_no`, `sgk_ref`, `sgk_date`, `commission_note`, `employed` (0/1), `created_at`, `updated_at`.

### 3.7 `weekly_reports`
`placement_id`, `week_no` (UNIQUE birlikte), `title`, `content`, `hours`, `status` (`gonderildi`/`onaylandi`/`revizyon`), `advisor_note`, `created_at`.

### 3.8 `evaluations`
`placement_id`, `evaluator` (`isletme`/`danisman`, UNIQUE birlikte), `punctuality`, `quality`, `learning`, `communication` (1–5), `comment`, `created_at`.

### 3.9 `notifications`
`user_id`, `title`, `message`, `link`, `is_read`, `created_at`. Son 20 kayıt listelenir.

### 3.10 `contracts` ve `contract_acceptances`
- `contracts`: `version` UNIQUE (`kvkk`, `staj`), `title`, `content`, `created_at`. Metinler `lib/contracts.mjs` içinde tanımlı ve `ensureContracts()` ile upsert edilir.
- `contract_acceptances`: `user_id`, `contract_id`, `accepted_at`, `ip_address`, `user_agent`. Her kayıtta iki onay satırı oluşur.

### 3.11 `announcements`
`title`, `body`, `audience` (`all`/`student`/`company`/`commission`/`tso`/`user`), `target_user_id`, `created_by`, `created_at`. Oluşturulduğunda hedef kitleye `notifications` kaydı düşülür.

### İlişkiler ve Indexler
Tüm child tablolar FK + `ON DELETE CASCADE` (announcements.created_by: `ON DELETE SET NULL`). Indexler: `applications(student_id)`, `applications(posting_id)`, `postings(company_id)`, `notifications(user_id)`.

---

## 4. Kimlik Doğrulama, Oturum ve Yetkilendirme

- **Oturum:** `kk_session=<base64url(payload)>.<base64url(HMAC-SHA256)>`; payload `{ uid, role, exp }`.
- **Doğrulama:** İmza `crypto.timingSafeEqual` ile karşılaştırılır; `exp < Date.now()` ise geçersiz. Ardından `users` tablosundan güncel rol ve bilgiler okunur (rol değişikliği anında etkili olur).
- **Şifre:** `scrypt(password, salt, 64)` → `salt:hash`; doğrulama sabit zamanlı.
- **Başlangıç yöneticisi:** `ensureAdmin()` her istekte çağrılır; yoksa `admin@devrek.edu.tr` / `Admin123!` oluşturur ve sözleşme metinlerini garanti eder. Demo/seed hesabı yoktur.
- **Rol koruması:** `server.mjs` içindeki `requireRole()` oturumu ve rolü kontrol eder; uygunsuz erişimde ilgili rolün ana sayfasına veya `/giris`e 303 yönlendirme.
- **Çıkış:** `POST /cikis` çerezi geçersiz kılar.

> **Üretim önerisi:** `SESSION_SECRET` zorunlu ortam değişkeni yapılmalı, `Secure` bayrağı HTTPS ile eklenmeli, oturum yenilenmesi ve CSRF token eklenmelidir.

---

## 5. Modüller ve İş Akışları

### 5.1 Herkese Açık Sayfalar
| Rota | İçerik |
|---|---|
| `/` | Tanıtım, canlı istatistikler, giriş kartı, süreç ve modüller, footer |
| `/ogrenciler`, `/isletmeler` | Rol bazlı tanıtım sayfaları, kayıt/giriş CTA |
| `/kayit` | Öğrenci veya işletme kaydı; sözleşme metinleri + zorunlu onay |
| `/giris` | E-posta + şifre; "Şifremi unuttum", Öğrenci/İşletme Kaydı butonları |
| `/sifre-sifirla` | 2 adım: e-posta kayıtlıysa yeni şifre formuna yönlendir (kod/e-posta gönderimi yok) |
| `/sitemap.xml`, `/robots.txt` | SEO; panel yolları `Disallow` |
| `/assets/style.css` | Statik CSS |

### 5.2 Kayıt Kuralları
**Öğrenci:** ad soyad, öğrenci no, program (16 seçenek), **sınıf (1–4 zorunlu)**, e-posta (tekil), şifre (≥6), KVKK + sözleşme onayı. Kayıt sonrası `students` satırı `profile_completion = 30`, `kvkk_consent = 1`; komisyona bildirim; oturum açılır ve `/ogrenci/profil`e yönlenir.

**İşletme:** işletme adı, TSO sicil no (tekil), sektör, yetkili adı, telefon, e-posta, **adres (zorunlu)**, şifre, sözleşme onayı. `companies.verified = 'beklemede'`; TSO'ya ve işletmeye bildirim; `/isletme`e yönlenir.

### 5.3 Öğrenci Paneli (`/ogrenci/*`)
| Rota | İşlev |
|---|---|
| `/ogrenci` | Profil doluluğu, aktif başvuru, önerilen ilanlar, son başvurular, aktif staj özeti |
| `/ogrenci/ilanlar` | Yayındaki + TSO onaylı ilanlar; arama, program, sektör, "sadece bölümüme uygun" filtreleri; eşleşme puanına göre sıralı; kartta **İncele ve Başvur** / **Başvuruldu** / **Başvurular kapandı** durumu |
| `/ogrenci/ilanlar/:id` | İlan detayı, başvuru aralığı, çalışma şekli, aranan nitelikler, eşleşme analizi, **CV yükleme formu** |
| `/ogrenci/basvurular` | Açık ve kapanan başvurular; **reddedilme gerekçesi doğrudan başvuru altında**; CV dosya adı; teklif kabul, geri çekme, **Başvuruyu Düzenle** |
| `/ogrenci/basvurular/:id/duzenle` | `gonderildi`/`inceleniyor` aşamasında yeni CV yükleme (eski dosya silinir, işletmeye bildirilir) |
| `/ogrenci/defter` | Haftalık rapor ekleme (hafta no tekil), rapor listesi, danışman/işletme değerlendirmeleri |
| `/ogrenci/profil` | Ad, telefon, **sınıf**, GPA, LinkedIn, yetkinlikler, sertifikalar, ilgi alanları, 1 dil, hakkında; `profile_completion` yeniden hesaplanır |

**Başvuru kuralları (`POST /basvuru`):**
1. Öğrenci rolü ve profil zorunlu.
2. İlan `status = 'yayinda'` olmalı.
3. `apply_start <= bugün <= deadline` (ISO tarih karşılaştırması); aksi hâlde başvuru engelli.
4. Aynı ilana tekrar başvuru yok (UNIQUE).
5. `status = 'kabul'` sayısı `< quota`.
6. CV dosyası zorunlu: PDF/DOC/DOCX, ≤ 5 MB.
7. İşletmeye "Yeni staj başvurusu" bildirimi.

### 5.4 İşletme Paneli (`/isletme/*`)
| Rota | İşlev |
|---|---|
| `/isletme` | İlan/başvuru/stajyer istatistikleri, doğrulama uyarısı, son kayıtlar |
| `/isletme/ilanlar` | İlan tablosu; **Düzenle / Geri Al (taslak) / Kapat / Sil** |
| `/isletme/ilanlar/yeni` | İlan oluşturma formu (başvuru aralığı, çalışma şekli, nitelikler, yetkinlikler, imkanlar) |
| `/isletme/ilanlar/:id` | İlan düzenleme (kapatılmış ilanlar dahil); kayıt sonrası `onay_bekliyor` |
| `/isletme/basvurular` | Arama/ilan/durum filtreli aday havuzu, eşleşme puanı |
| `/isletme/basvurular/:id` | Aday profili, **CV indirme linki**, durum güncelleme ve **ret gerekçesi (zorunlu)** |
| `/isletme/stajyerler` | Yerleştirilen öğrenciler, 4 kriterli değerlendirme (1–5), istihdam işaretleme |
| `/isletme/profil` | Adres ve iletişim bilgileri düzenleme |

**Değerlendirme kuralları:** `kabul`/`geri_cekildi` kesinleşmiştir, değiştirilemez. `reddedildi` seçilirse `company_note` boş olamaz; gerekçe öğrenciye hem bildirimde hem başvuru altında gösterilir. Durum geçişleri: `gonderildi → inceleniyor | reddedildi`; `inceleniyor → mulakat | teklif | reddedildi`; `mulakat → teklif | reddedildi`; `teklif → reddedildi`.

### 5.5 Staj Komisyonu (`/komisyon/*`)
- `/komisyon`: bekleyen ilan/yerleştirme/SGK/rapor sayıları
- `/komisyon/ilanlar`: onayla (`yayinda`) veya gerekçeli reddet; işletmeye bildirim
- `/komisyon/yerlesimler`: danışman + tarih atayarak onayla → SGK referansı gir → `tamamla`
- `/komisyon/defter`: haftalık raporları onayla / revizyon iste; öğrenciye bildirim

### 5.6 Devrek TSO (`/tso/*`)
- `/tso`: bekleyen/onaylı işletme, yerleştirme, memnuniyet özeti
- `/tso/isletmeler`: sicil doğrulaması onayla / gerekçeli reddet; işletmeye bildirim
- `/tso/raporlar`: istihdam oranı, dönüşüm, memnuniyet, program bazlı yerleştirme, sektör dağılımı, top işletmeler

### 5.7 Admin (`/admin/*`)
- `/admin`: genel istatistikler ve modül bağlantıları
- `/admin/users`: tüm kullanıcılar; **ad/off "Detay" bağlantısı**, rol değiştirme, silme
- `/admin/users/:id`: **kayıt detayları** — e-posta, telefon, adres, öğrenci profili (no, program, sınıf, GPA, yetkinlikler, hakkında, portfolyo) veya işletme profili (sicil, vergi no, adres, yetkili, web, doğrulama), sözleşme onayları (tarih + IP), bildirim sayısı
- `/admin/companies`, `/admin/postings`, `/admin/applications`: listeleme, durum güncelleme, silme (silme işlemleri ilgili kullanıcılara bildirim üretir)
- `/admin/contracts`: aktif KVKK + staj metinleri ve son 100 onay kaydı
- `/admin/announcements`: **hedef kitleli duyuru** (`all`, `student`, `company`, `commission`, `tso`, `user`) ve gönderilen duyuruların listesi/silme

### 5.8 Bildirimler (`/bildirimler`)
Son 20 bildirim + kullanıcıya yönelik duyurular ayrı bölümde; "Tümünü Okundu İşaretle" action'ı; üst çubukta okunmamış sayaç.

---

## 6. Akıllı Eşleştirme Algoritması (`lib/matching.mjs`)

| Faktör | Maks | Kural |
|---|---|---|
| Bölüm Uyumu | 40 | Program birebir eşitse 40; aynı `group` (ör. "Yazılım ve Bilişim Teknolojileri") ise 26; aksi 8 |
| Yetkinlik Örtüşmesi | 30 | `eşleşen / ilan yetkinlik sayısı × 30` (Türkçe küçük harf normalizasyonu) |
| Akademik Başarı | 15 | GPA ≥3.5 → 15, ≥3.0 → 12, ≥2.5 → 8, diğer 4 |
| Yabancı Dil | 10 | İngilizce ve seviyesi "Başlangıç" değilse 10 |
| Profil Doluluğu | 5 | ≥80 → 5, ≥50 → 3, diğer 0 |

Toplam 100 üzerinden: ≥85 "Mükemmel", ≥70 "Güçlü", ≥50 "Uygun", diğer "Düşük".

---

## 7. Sözleşme / KVKK Akışı

1. `ensureContracts()` ile `kvkk` ve `staj` metinleri `contracts` tablosuna yazılır.
2. Kayıt formunda metinler görünür ve `contract` onay kutusu zorunludur (`required` + sunucu kontrolü).
3. Kayıt sonrası `recordContractAcceptance()` iki satır ekler: `user_id`, `contract_id`, `accepted_at`, `ip_address` (`x-forwarded-for` / `remoteAddress`), `user_agent`.
4. Admin `/admin/contracts` ve `/admin/users/:id` ekranlarında denetlenebilir.

---

## 8. CV Yükleme ve İndirme

- Form: `enctype="multipart/form-data"`, alan adı `cv`.
- `server.mjs::parseForm()` boundary ile ikili güvenli (`latin1` köprü) ayrıştırma yapar; tekil ve çoğul alanları destekler.
- `lib/actions.mjs::saveCv()`: uzantı `.pdf`/`.doc`/`.docx`, boyut ≤ 5 MB, dosya adı sanitize, `data/uploads/<timestamp>-<uuid><ext>`.
- `GET /api/cv/:id`: oturum zorunlu; erişim yalnızca başvurunun işletmesi, başvuran öğrenci, komisyon/TSO veya admin; `path.basename` ile dizin geçişi engelli; `Content-Disposition: attachment` + UTF-8 dosya adı.

---

## 9. Tarih ve SEO Kuralları

- `formatDate`: `tr-TR`, `{ day: 'numeric', month: 'long', year: 'numeric' }` → **"22 Aralık 2026"** (gün ay yıl).
- `formatDateTime`: gün ay yıl + saat:dakika.
- Ham `YYYY-MM-DD` yalnızca `<input type="date">` değerlerinde ve tarih karşılaştırmalarında kullanılır.
- `<html lang="tr">`, `title`/`description`, Open Graph, `robots`, `/sitemap.xml`, `/robots.txt`; panel yolları arama motorlarına kapalı.

---

## 10. POST Rota / Action Envanteri

| Grup | Rotalar |
|---|---|
| Kimlik | `/giris`, `/cikis`, `/kayit`, `/sifre-sifirla` |
| Genel | `/bildirimler/okundu` |
| Öğrenci | `/basvuru`, `/basvuru/duzenle`, `/basvuru/geri-cek`, `/basvuru/teklif`, `/defter`, `/ogrenci/profil` |
| İşletme | `/isletme/profil`, `/isletme/ilanlar/yeni`, `/isletme/ilanlar/guncelle`, `/isletme/ilanlar/kapat`, `/isletme/ilanlar/geri-al`, `/isletme/ilanlar/sil`, `/isletme/basvurular/durum`, `/isletme/degerlendirme` |
| Komisyon | `/komisyon/ilanlar/onayla`, `/komisyon/ilanlar/reddet`, `/komisyon/yerlesimler/onayla`, `/komisyon/yerlesimler/sgk`, `/komisyon/yerlesimler/tamamla`, `/komisyon/defter/karar` |
| TSO | `/tso/isletmeler/karar` |
| Admin | `/admin/users/rol`, `/admin/users/sil`, `/admin/companies/durum`, `/admin/companies/sil`, `/admin/postings/durum`, `/admin/postings/sil`, `/admin/basvurular/sil`, `/admin/duyuru`, `/admin/duyuru/sil` |

Tüm action'lar `303 See Other` + `?ok=` / `?err=` mesajıyla yönlendirir; hatalar `fail()` ile fırlatılan `{ redirect }` nesnesi üzerinden yakalanır.

---

## 11. Güvenlik ve Üretim Önerileri

Mevcut sürüm yerel demo/prototip içindir. Gerçek canlıya alınırken ekibin şunları eklemesi önerilir:

1. **HTTPS + `Secure` cookie**, zorunlu `SESSION_SECRET`, oturum sabitlenmesi (login sonrası yenileme).
2. **CSRF koruması** (tüm POST formlarına token) ve `SameSite=Strict` değerlendirmesi.
3. **Rate limiting** (giriş, kayıt, şifre sıfırlama) ve hesap kilitleme.
4. **Gerçek e-posta doğrulama + şifre sıfırlama**: mevcut sıfırlama yalnızca e-posta varlık kontrolüne dayanır; üretimde SMTP + tek kullanımlık token şarttır.
5. **Şifre politikası**: uzunluk ≥ 10, karmaşıklık, `scrypt` parametrelerinin ayarlanması; olası argon2 geçişi.
6. **Dosya güvenliği**: MIME + sihirli bayt kontrolü, antivirüs, dosyaları web kökü dışında veya nesne depolamada tutma, `Content-Security-Policy` / `X-Content-Type-Options`.
7. **Veritabanı**: eşzamanlı yazma ve yedekleme için PostgreSQL'e geçiş (şema `schema.sql`'den taşınabilir); düzenli yedekleme.
8. **Loglama ve denetim**: admin işlemleri, rol değişiklikleri, CV indirmeleri için ayrı audit log tablosu.
9. **Yetki ayrımı**: komisyon/TSO rollerinin kapsamı netleştirilmeli; admin rolü için iki faktörlü doğrulama.
10. **Test otomasyonu**: rol bazlı erişim, başvuru aralığı, kontenjan, ret zorunluluğu ve CV erişim testleri.

---

## 12. Kurulum, Yedekleme ve Test

### Kurulum
```bash
npm start
# Tarayıcı: http://localhost:3000
# Admin: admin@devrek.edu.tr / Admin123!  (ilk istekte otomatik oluşur)
```
Veritabanı düzenleme: **DB Browser for SQLite** ile `data/kariyer-koprusu.db` açılabilir; değişiklik öncesi sunucu durdurulmalı ve DB kopyalanmalıdır. Yeni kolon eklenirse hem `schema.sql` hem `lib/db.mjs::addMissingColumns()` güncellenmelidir.

### Önerilen Test Senaryoları
1. Öğrenci kaydı: sınıfsız / sözleşmesiz → reddedilmeli; geçerli kayıt → `class_year` ve 2 onay satırı.
2. İşletme kaydı: adressiz → reddedilmeli; TSO onayı öncesi ilan oluşturulamamalı.
3. İlan: başvuru aralığı dışında başvuru → engel; bitiş sonrası "Başvurular kapandı".
4. Başvuru: PDF yükleme → DB'de `cv_path`; işletme `/api/cv/:id` ile indirebilmeli; anonim 401, başka işletme 403.
5. Ret: gerekçesiz → engel; gerekçeli → öğrenci bildirimi "Başvurunuz reddedildi" ve başvuru altında gerekçe.
6. Admin: `/admin/users/:id` ile iletişim/adres/sözleşme onayları görünmeli; duyuru belirlenen hedef kitleye gitmeli.
7. SEO: `/sitemap.xml`, `/robots.txt`, tüm sayfalarda `<html lang="tr">` ve gün ay yıl tarih düzeni.

---

## 13. Bilinen Sınırlamalar (Teknik Borç)
- Şifre sıfırlama e-posta göndermez; yalnızca kayıtlı e-posta kontrolü yapar.
- E-posta doğrulama kodu akışı bilinçli olarak kaldırılmıştır (`email_verified` her zaman 1).
- Veritabanı tek dosyalı SQLite'dır; yüksek eşzamanlı yazma ve çoklu sunucu için uygun değildir.
- Sunucu tarafı HTML üretimi tek dosya şablon fonksiyonlarına dayanır; büyüyen ekip için ayrı `.html` şablon dosyaları + şablon motoru (ör. EJS/Nunjucks) önerilir.
- Tarih/saat `datetime('now')` UTC üretir; `formatDateTime` UTC'yi yerel saate çevirir.
