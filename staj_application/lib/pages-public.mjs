import { documentHtml, publicHeader, publicFooter, esc, e, icon, alert, flash, pageHeader, statCard, sectionCard, emptyState, field, formButton, logo, notificationItem, badge } from "./views.mjs";
import { PROGRAM_NAMES, SEKTORLER, SINIFLAR } from "./constants.mjs";
import { CONTRACTS } from "./contracts.mjs";
import { getLandingStats, getNotifications } from "./queries.mjs";
import { formatDate } from "./utils.mjs";

const STEPS = [
  { title: "Kurumsal kayıt ve kontenjan", text: "Devrek TSO üyesi işletme sicil doğrulamasıyla sisteme katılır, dönem kontenjanını ve aranan becerileri ilan eder." },
  { title: "Profil ve başvuru", text: "Öğrenci dijital özgeçmişini oluşturur; bölüm ve yetkinlik uyumuna göre sıralanan ilanlara CV'siyle başvurur." },
  { title: "Mülakat ve eşleşme", text: "İşletme adayları inceler, mülakat daveti gönderir; karşılıklı teyit ile staj eşleşmesi kesinleşir." },
  { title: "Evrak ve SGK onayı", text: "Staj komisyonu yerleştirmeyi onaylar; MYO idari birimi SGK işe giriş bildirgesini dijital olarak işler." },
  { title: "Staj, izleme ve kapanış", text: "Haftalık dijital staj defteri, işletme ve danışman değerlendirmesi, istihdam takibi tek panelde." },
];

export async function landingPage(user) {
  const s = await getLandingStats();
  const body = `<div class="landing">
    ${publicHeader(user)}
    <section class="hero"><div class="hero-inner">
      <div class="hero-copy">
        <span class="pill"><span class="pill-dot"></span> Üniversite–Sanayi İş Birliği · 2026-2027</span>
        <h1>Stajı doğru işletmeyle,<br><em>doğru zamanda</em> buluşturuyoruz.</h1>
        <p>Devrek MYO öğrencilerinin niteliklerine uygun yerel işletmelerde staj yapmasını sağlayan; başvuru, onay, SGK, dijital staj defteri ve istihdam takibini uçtan uca dijitalleştiren platform.</p>
        <div class="hero-cta"><a href="#giris" class="btn btn-primary">Platformu keşfet ${icon("arrow", 18)}</a><a href="#nasil" class="btn btn-outline-light">Nasıl Çalışır?</a></div>
        <div class="hero-stats">
          <div><strong>${s.companies}</strong><span>TSO onaylı işletme</span></div>
          <div><strong>${s.postings}</strong><span>aktif staj ilanı</span></div>
          <div><strong>${s.students}</strong><span>öğrenci profili</span></div>
          <div><strong>${s.placements}</strong><span>eşleşen staj</span></div>
        </div>
      </div>
      <div class="hero-login" id="giris"><div class="login-card">
        <div class="login-card-head"><div><h2>Portala Giriş</h2><p>E-posta adresiniz ve şifreniz ile portala erişebilirsiniz.</p></div>
          <span class="secure-chip">${icon("lock", 14)} KVKK uyumlu</span></div>
        <form method="post" action="/giris" class="stack-sm">
          <div class="field"><label for="hero-email">E-posta</label><input id="hero-email" name="email" type="email" placeholder="ornek@devrek.edu.tr" required></div>
          <div class="field"><label for="hero-password">Şifre</label><input id="hero-password" name="password" type="password" placeholder="••••••••" required></div>
          <button class="btn btn-primary btn-block" type="submit">Giriş Yap ${icon("arrow", 17)}</button>
        </form>
        <p class="auth-alt-link">Hesabınız yok mu? <a href="/kayit">Öğrenci veya işletme kaydı</a></p>
      </div></div>
    </div></section>
    <section class="landing-strip">
      <div class="strip-item"><strong>%${s.satisfaction}</strong><span>işletme memnuniyeti</span></div>
      <div class="strip-item"><strong>${s.employmentRate}%</strong><span>staj sonrası istihdam</span></div>
      <div class="strip-item"><strong>7/24</strong><span>dijital başvuru erişimi</span></div>
      <div class="strip-item"><strong>6698</strong><span>KVKK uyumlu</span></div>
    </section>
    <section class="section-pad" id="nasil"><div class="section-inner">
      <span class="kicker">Süreç</span><h2>Beş adımda staj eşleşmesi</h2>
      <div class="step-grid">${STEPS.map((st, i) => `<article class="step-card"><span class="step-no">0${i + 1}</span><h3>${esc(st.title)}</h3><p>${esc(st.text)}</p></article>`).join("")}</div>
    </div></section>
    <section class="section-pad section-alt" id="moduller"><div class="section-inner">
      <span class="kicker">Modüller</span><h2>Tüm paydaşlar için tek platform</h2>
      <div class="module-grid">
        <article class="module-card"><span class="module-icon">${icon("graduation", 22)}</span><h3>Öğrenci</h3><p>Dijital portfolyo, akıllı eşleştirme, CV ile başvuru, dijital staj defteri.</p><a href="/ogrenciler" class="btn btn-outline btn-sm">Öğrenciler için</a></article>
        <article class="module-card"><span class="module-icon">${icon("building", 22)}</span><h3>İşletme</h3><p>TSO doğrulaması, ilan yönetimi, aday havuzu, mülakat ve değerlendirme.</p><a href="/isletmeler" class="btn btn-outline btn-sm">İşletmeler için</a></article>
        <article class="module-card"><span class="module-icon">${icon("shield", 22)}</span><h3>Komisyon ve TSO</h3><p>İlan ve yerleştirme onayı, SGK takibi, sicil doğrulaması ve raporlama.</p><a href="/giris" class="btn btn-outline btn-sm">Giriş yap</a></article>
      </div>
    </div></section>
    ${publicFooter()}
  </div>`;
  return documentHtml({ title: null, body });
}

export function publicIntroPage(user, kind) {
  const isStudent = kind === "ogrenciler";
  const body = `<div class="landing public-page">
    ${publicHeader(user, kind)}
    <section class="public-hero"><div class="public-hero-inner">
      <div>
        <span class="pill"><span class="pill-dot"></span> ${isStudent ? "Öğrenciler için" : "İşletmeler için"}</span>
        <h1>${isStudent ? "Staj yolculuğunuz <em>tek ekranda</em>." : "İşletmenize uygun stajyeri <em>hızla</em> bulun."}</h1>
        <p class="lead">${isStudent
          ? "Devrek MYO öğrencileri için dijital portfolyo, akıllı eşleştirme ve başvuru takibi bir arada. CV'nizle başvurun, süreci şeffaf biçimde izleyin."
          : "Devrek TSO üyesi işletmeler için staj ilanı yönetimi, nitelikli aday havuzu, mülakat takibi ve dijital değerlendirme tek platformda."}</p>
        <div class="hero-cta">
          <a href="/kayit?rol=${isStudent ? "ogrenci" : "isletme"}" class="btn btn-primary">${isStudent ? "Öğrenci kaydı oluştur" : "İşletme kaydı oluştur"} ${icon("arrow", 18)}</a>
          <a href="/giris" class="btn btn-outline">${isStudent ? "Öğrenci girişi yap" : "İşletme girişi yap"}</a>
        </div>
        <ul class="public-points">${(isStudent ? [
          "Ücretsiz öğrenci hesabı", "Yazılım ve siber güvenlik programları", "CV ile tek tık başvuru", "Mobil uyumlu arayüz",
        ] : [
          "TSO üye sicili ile doğrulama", "Başvuru aralığı ve çalışma şekli", "Eşleşme puanlı aday havuzu", "CV doğrudan işletmeye iletir",
        ]).map((t) => `<li>${icon("checkCircle", 17)} ${esc(t)}</li>`).join("")}</ul>
      </div>
      <div class="public-preview">
        ${isStudent ? `<div class="preview-head"><span class="preview-kicker">Eşleşme puanı</span><span class="preview-badge">%92 uyum</span></div>
          <h3>Siber Güvenlik Stajyeri</h3><p class="preview-sub">BilgiNet Yazılım · Devrek · Hibrit</p>
          <div class="preview-score">${[["Bölüm uyumu", 100], ["Yetkinlikler", 84], ["Not ortalaması", 76], ["Yabancı dil", 88]].map(([l, w]) => `<div><span>${l}</span><div class="preview-bar"><i style="width:${w}%"></i></div></div>`).join("")}</div>
          <div class="preview-tags"><span>Siber Güvenlik</span><span>Linux</span><span>Python</span></div>
          <div class="preview-cta">CV ile başvuruya uygun · Son tarih 30 gün</div>`
          : `<div class="preview-head"><span class="preview-kicker">Aday havuzu</span><span class="preview-badge">CV'ler hazır</span></div>
            ${[["EY", "Elif Yılmaz", "Bilgisayar Programcılığı · 3. sınıf", "%92"], ["SD", "Selin Demir", "Siber Güvenlik · 2. sınıf", "%88"], ["BK", "Burak Kaya", "Yazılım Mühendisliği · 4. sınıf", "%84"]].map(([ini, n, d, sc]) => `<div class="preview-candidate"><span class="preview-avatar">${ini}</span><div><strong>${n}</strong><small>${d}</small></div><span class="preview-score-chip">${sc}</span></div>`).join("")}
            <div class="preview-cta">İlan: Ofis / Hibrit / Uzaktan seçeneği</div>`}
      </div>
    </div></section>
    <section class="public-section"><div class="public-section-inner">
      <span class="kicker">Özellikler</span><h2>${isStudent ? "Staj sürecinizin her adımı elinizin altında" : "Staj yönetimini tek panelde toplayın"}</h2>
      <div class="public-grid">${(isStudent ? [
        ["user", "Dijital portfolyo", "Bölüm, sınıf, not ortalaması, yetkinlikler ve sertifikalar tek profilde."],
        ["target", "Akıllı eşleştirme", "İlanlar bölüm, yetkinlik, GPA ve dil seviyesine göre puanlanır."],
        ["send", "CV ile başvuru", "CV'nizi yükleyin, doğrudan işletmeye iletin; durumunu takip edin."],
        ["book", "Dijital staj defteri", "Haftalık çalışmalarınızı kaydedin, danışman onayını görün."],
        ["clipboard", "Şeffaf süreç", "Komisyon onayı ve SGK işe giriş adım adım görünür."],
        ["shield", "KVKK uyumlu", "Kişisel verileriniz açık rızanızla yalnızca staj süreci için işlenir."],
      ] : [
        ["shield", "TSO sicil doğrulaması", "İşletmeniz Devrek TSO üye sicili ile doğrulanır."],
        ["briefcase", "İlan yönetimi", "Başvuru aralığı, kontenjan, çalışma şekli ve nitelikleri belirleyin."],
        ["users", "Aday havuzu", "Başvuran öğrenciler eşleşme puanına göre sıralanır."],
        ["calendar", "Mülakat ve teklif", "Adayları inceleyin, ret gerekçesini iletin, teklif verin."],
        ["book", "Stajyer takibi", "Haftalık defter kayıtlarını onaylayın, performans değerlendirmesi yapın."],
        ["chart", "İstihdam raporları", "Staj sonrası istihdam durumunu TSO raporlarında izleyin."],
      ]).map(([ic, t, tx]) => `<article class="public-card"><span class="public-card-icon">${icon(ic, 20)}</span><h3>${esc(t)}</h3><p>${esc(tx)}</p></article>`).join("")}</div>
    </div></section>
    <section class="public-cta"><div class="public-cta-inner"><div><h2>${isStudent ? "Staj yerinizi bugün bulmaya başlayın" : "İşletme hesabınızı oluşturun"}</h2><p>${isStudent ? "Öğrenci hesabınızı oluşturun, sözleşmeleri onaylayın ve size uygun ilanları görün." : "TSO sicil doğrulaması sonrası ilan oluşturarak aday havuzuna erişin."}</p></div>
      <div class="public-cta-actions"><a href="/kayit?rol=${isStudent ? "ogrenci" : "isletme"}" class="btn btn-primary">${isStudent ? "Öğrenci Kaydı" : "İşletme Kaydı"} ${icon("arrow", 17)}</a><a href="${isStudent ? "/isletmeler" : "/ogrenciler"}" class="btn btn-outline">${isStudent ? "İşletmeler için" : "Öğrenciler için"}</a></div>
    </div></section>
    ${publicFooter()}
  </div>`;
  return documentHtml({ title: isStudent ? "Öğrenciler için Kariyer Köprüsü" : "İşletmeler için Kariyer Köprüsü", body });
}

export function registerPage(user, params = {}) {
  const isCompany = params.rol === "isletme";
  const body = `<div class="auth-page register-page"><div class="auth-panel">
    <a href="/" class="auth-brand">${logo(42)}<span><strong>Kariyer Köprüsü</strong><small>Devrek MYO × Devrek TSO</small></span></a>
    <div class="auth-panel-copy"><span class="pill"><span class="pill-dot"></span> Güvenli kayıt</span>
      <h1>Kariyerinizin ilk köprüsünü birlikte kuruyoruz.</h1>
      <p>Öğrenci ve işletme hesapları gerçek bilgilerle oluşturulur; KVKK ve staj sözleşmesi onayı kayıt altına alınır.</p>
      <ul class="auth-points"><li>${icon("check", 18)} Gerçek veritabanına kayıt</li><li>${icon("shield", 18)} KVKK uyumlu sözleşme onayı</li><li>${icon("checkCircle", 18)} Mobil ve masaüstü uyumlu</li></ul>
    </div>
    <div class="auth-panel-foot"><span>BEUN Devrek MYO</span><span>•</span><span>Devrek TSO</span><span>•</span><span>2026-2027</span></div>
  </div>
  <div class="auth-form-wrap register-form-wrap"><div class="auth-form auth-form-wide">
    <div class="auth-form-head"><a href="/" class="back-link">${icon("arrow", 15, "back-arrow")} Ana sayfaya dön</a><h2>${isCompany ? "İşletme kaydı" : "Öğrenci kaydı"}</h2><p>Bilgilerinizi eksiksiz doldurun.</p></div>
    <div class="role-switch"><a href="/kayit?rol=ogrenci"${!isCompany ? ' class="active"' : ""}>${icon("graduation", 16)} Öğrenci</a><a href="/kayit?rol=isletme"${isCompany ? ' class="active"' : ""}>${icon("building", 16)} İşletme</a></div>
    ${user ? alert("Zaten giriş yapmışsınız. Yeni hesap oluşturursanız oturumunuz değişir.", "info") : ""}
    ${flash(params)}
    <form method="post" action="/kayit" class="stack">
      <input type="hidden" name="role" value="${isCompany ? "company" : "student"}">
      ${isCompany ? `
        <div class="form-grid">${field({ label: "İşletme adı", name: "company_name", required: true, placeholder: "Örn. BilgiNet Yazılım" })}${field({ label: "Devrek TSO sicil no", name: "registry_no", required: true, placeholder: "DT-2026-0000" })}</div>
        <div class="form-grid">${field({ label: "Faaliyet alanı", name: "sector", type: "select", required: true, options: [{ value: "", label: "Sektör seçin" }, ...SEKTORLER] })}${field({ label: "Yetkili ad soyad", name: "contact_name", required: true, placeholder: "Ad Soyad" })}</div>
        <div class="form-grid">${field({ label: "Telefon", name: "phone", placeholder: "0 (372) 000 00 00" })}${field({ label: "E-posta", name: "email", type: "email", required: true, placeholder: "info@isletme.com" })}</div>
        ${field({ label: "İşletme adresi", name: "address", required: true, hint: "Mahalle, sokak, bina ve ilçe bilgisi", placeholder: "Cumhuriyet Mah. No: 12, Devrek / Zonguldak" })}
      ` : `
        <div class="form-grid">${field({ label: "Ad soyad", name: "name", required: true, placeholder: "Ad Soyad" })}${field({ label: "Öğrenci numarası", name: "student_no", required: true, placeholder: "2024101001" })}</div>
        <div class="form-grid">${field({ label: "Program", name: "program", type: "select", required: true, options: [{ value: "", label: "Program seçin" }, ...PROGRAM_NAMES] })}${field({ label: "Sınıf", name: "class_year", type: "select", required: true, options: [{ value: "", label: "Sınıf seçin" }, ...SINIFLAR.map((y) => ({ value: y, label: `${y}. Sınıf` }))] })}</div>
        <div class="form-grid">${field({ label: "E-posta", name: "email", type: "email", required: true, placeholder: "ad.soyad@devrek.edu.tr" })}${field({ label: "Şifre", name: "password", type: "password", required: true, hint: "En az 6 karakter", extra: 'minlength="6"' })}</div>
      `}
      ${isCompany ? field({ label: "Şifre", name: "password", type: "password", required: true, hint: "En az 6 karakter", extra: 'minlength="6"' }) : ""}
      <div class="contract-box"><strong>Onaylayacağınız metinler</strong>${CONTRACTS.map((c) => `<div><b>${esc(c.title)}</b><p>${esc(c.content)}</p></div>`).join("")}</div>
      <label class="consent"><input type="checkbox" name="contract" value="on" required><span>KVKK aydınlatma metnini ve staj sözleşmesi taslağını okudum; kişisel verilerimin staj eşleştirme süreçleri için işlenmesini ve sözleşme koşullarını kabul ediyorum.</span></label>
      <button type="submit" class="btn btn-primary btn-block">${icon("arrow", 17)} ${isCompany ? "İşletme Kaydı Oluştur" : "Öğrenci Kaydı Oluştur"}</button>
    </form>
    <p class="auth-hint">Zaten hesabınız var mı? <a href="/giris">Giriş yapın</a></p>
  </div></div></div>`;
  return documentHtml({ title: "Kayıt", body });
}

export function loginPage(params = {}) {
  const body = `<div class="auth-page"><div class="auth-panel">
    <a href="/" class="auth-brand">${logo(42)}<span><strong>Kariyer Köprüsü</strong><small>Devrek MYO × Devrek TSO</small></span></a>
    <div class="auth-panel-copy"><span class="pill"><span class="pill-dot"></span> Dijital staj eşleştirme platformu</span>
      <h1>Kariyerinizin ilk köprüsünü birlikte kuruyoruz.</h1>
      <p>Devrek MYO öğrencileri, Devrek TSO üyesi işletmeler ve staj komisyonu için tek platformda başvuru, onay, evrak ve değerlendirme süreçleri.</p>
      <ul class="auth-points"><li>${icon("target", 18)} Yetkinlik bazlı akıllı eşleştirme</li><li>${icon("shield", 18)} Komisyon onayı ve SGK takibi</li><li>${icon("book", 18)} Dijital staj defteri ve performans değerlendirme</li></ul>
    </div>
    <div class="auth-panel-foot"><span>BEUN Devrek MYO</span><span>•</span><span>Devrek TSO</span><span>•</span><span>2026-2027</span></div>
  </div>
  <div class="auth-form-wrap"><div class="auth-form">
    <div class="auth-form-head"><a href="/" class="back-link">${icon("arrow", 15, "back-arrow")} Ana sayfaya dön</a><h2>Hesabınıza giriş yapın</h2><p>Kurumsal e-posta adresiniz ile portala erişebilirsiniz.</p></div>
    ${flash(params)}
    <form method="post" action="/giris" class="stack">
      ${field({ label: "E-posta adresi", name: "email", type: "email", required: true, placeholder: "ornek@devrek.edu.tr", value: params.email ?? "", extra: 'autocomplete="username"' })}
      ${field({ label: "Şifre", name: "password", type: "password", required: true, placeholder: "••••••••", extra: 'autocomplete="current-password"' })}
      <button type="submit" class="btn btn-primary btn-block">Giriş Yap ${icon("arrow", 17)}</button>
    </form>
    <p class="auth-alt-link">Şifrenizi mi unuttunuz? <a href="/sifre-sifirla">Şifre sıfırlama</a></p>
    <div class="auth-register"><span class="auth-register-label">Hesabınız yok mu? Hemen kayıt olun.</span>
      <div class="auth-register-actions"><a href="/kayit?rol=ogrenci" class="btn btn-outline btn-sm">${icon("graduation", 15)} Öğrenci Kaydı</a><a href="/kayit?rol=isletme" class="btn btn-outline btn-sm">${icon("building", 15)} İşletme Kaydı</a></div>
    </div>
  </div></div></div>`;
  return documentHtml({ title: "Giriş", body });
}

export function resetPage(params = {}) {
  const email = (params.email ?? "").trim();
  const step2 = Boolean(email);
  const body = `<div class="auth-page"><div class="auth-panel">
    <a href="/" class="auth-brand">${logo(42)}<span><strong>Kariyer Köprüsü</strong><small>Devrek MYO × Devrek TSO</small></span></a>
    <div class="auth-panel-copy"><span class="pill"><span class="pill-dot"></span> Hesap güvenliği</span><h1>Şifrenizi güvenle yenileyin.</h1><p>Kayıtlı e-posta adresinizi girin; hesabınız bulunduğunda yeni şifrenizi belirleyebileceğiniz ekrana yönlendirilirsiniz.</p></div>
    <div class="auth-panel-foot"><span>BEUN Devrek MYO</span><span>•</span><span>Devrek TSO</span><span>•</span><span>2026-2027</span></div>
  </div><div class="auth-form-wrap"><div class="auth-form">
    <div class="auth-form-head"><a href="/giris" class="back-link">${icon("arrow", 15, "back-arrow")} Giriş ekranına dön</a><h2>${step2 ? "Yeni şifrenizi belirleyin" : "Şifrenizi mi unuttunuz?"}</h2><p>${step2 ? `${esc(email)} hesabı için yeni şifrenizi girin.` : "Kayıtlı e-posta adresinizi girin; hesabınızı doğrulayalım."}</p></div>
    <div class="reset-steps"><div class="reset-step${step2 ? "" : " active"}"><span>1</span> E-posta</div><div class="reset-step${step2 ? " active" : ""}"><span>2</span> Yeni şifre</div></div>
    ${flash(params)}
    ${!step2 ? `<form method="post" action="/sifre-sifirla" class="stack">
      ${field({ label: "E-posta adresi", name: "email", type: "email", required: true, placeholder: "ornek@devrek.edu.tr" })}
      <button type="submit" class="btn btn-primary btn-block">Devam et ${icon("arrow", 17)}</button>
    </form>
    <p class="auth-alt-link">Şifrenizi hatırladınız mı? <a href="/giris">Giriş yapın</a></p>`
    : `<form method="post" action="/sifre-sifirla" class="stack">
      <input type="hidden" name="email" value="${esc(email)}">
      ${field({ label: "Yeni şifre", name: "password", type: "password", required: true, hint: "En az 6 karakter", extra: 'minlength="6" autocomplete="new-password"' })}
      ${field({ label: "Yeni şifre (tekrar)", name: "password_confirm", type: "password", required: true, extra: 'minlength="6" autocomplete="new-password"' })}
      <button type="submit" class="btn btn-primary btn-block">Şifremi güncelle ${icon("check", 17)}</button>
    </form>`}
  </div></div></div>`;
  return documentHtml({ title: "Şifre Sıfırlama", body });
}

export async function notificationsPage(user, params) {
  const [notifications, announcements] = await Promise.all([
    getNotifications(user.id),
    (await import("./db.mjs")).query(
      "SELECT id, title, body, created_at FROM announcements WHERE audience = 'all' OR audience = $1 OR (audience = 'user' AND target_user_id = $2) ORDER BY id DESC LIMIT 20",
      [user.role, user.id],
    ),
  ]);
  const unread = notifications.filter((n) => !n.is_read);
  const read = notifications.filter((n) => n.is_read);
  const content = `<div class="section-gap">
    ${pageHeader({ eyebrow: "Hesap", title: "Bildirimler", description: "Başvuru, ilan, duyuru ve staj süreçlerine ait son gelişmeler.", actions: unread.length ? `<form method="post" action="/bildirimler/okundu"><button class="btn btn-outline btn-sm">${icon("check", 15)} Tümünü Okundu İşaretle</button></form>` : "" })}
    ${flash(params)}
    <div class="grid-4">
      ${statCard("Toplam Bildirim", notifications.length, "Son 20 bildirim", "bell", "stat-blue")}
      ${statCard("Okunmamış", unread.length, "Yeni gelişme", "send", "stat-amber")}
      ${statCard("Okunan", read.length, "Görüntülenen", "checkCircle", "stat-green")}
      ${statCard("Hesap", esc(user.name.split(" ")[0]), esc(user.email), "user", "stat-slate")}
    </div>
    ${announcements.length ? sectionCard("Duyurular", `<div class="list">${announcements.map((a) => `<div class="report-note"><div class="row-between"><strong>${esc(a.title)}</strong>${badge(formatDate(a.created_at), "info")}</div><p style="white-space:pre-line;margin-top:6px">${esc(a.body)}</p></div>`).join("")}</div>`, "Yönetim tarafından iletilen duyurular") : ""}
    ${unread.length ? sectionCard("Yeni bildirimler", `<div class="list">${unread.map(notificationItem).join("")}</div>`, `${unread.length} okunmamış bildirim`) : ""}
    ${sectionCard("Okunan bildirimler", read.length ? `<div class="list">${read.map(notificationItem).join("")}</div>` : emptyState("bell", "Okunmuş bildirim yok", "Yeni gelişmeler burada görünecek."))}
  </div>`;
  return documentHtml({ title: "Bildirimler", body: content });
}
