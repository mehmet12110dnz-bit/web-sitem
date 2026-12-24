export const PROGRAMLAR = [
  { name: "Bilgisayar Programcılığı", short: "Bilgisayar", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Web Tasarım ve Kodlama", short: "Web Tasarım", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Bilgisayar Teknolojisi ve Bilişim Sistemleri", short: "Bilişim Sistemleri", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Bilgisayar Mühendisliği", short: "Bilgisayar Müh.", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Yazılım Mühendisliği", short: "Yazılım Müh.", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Siber Güvenlik", short: "Siber Güvenlik", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Bilgi Güvenliği, Kriptografi ve Yazılım Mühendisliği", short: "Bilgi Güvenliği", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Bilişim Sistemleri Mühendisliği", short: "Bilişim Müh.", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Yapay Zekâ Mühendisliği", short: "Yapay Zekâ", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Veri Bilimi ve Analitiği", short: "Veri Bilimi", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Bilgi Yönetimi", short: "Bilgi Yönetimi", group: "Yazılım ve Bilişim Teknolojileri" },
  { name: "Büro Yönetimi ve Yönetici Asistanlığı", short: "Büro Yönetimi", group: "Büro Hizmetleri ve Sekreterlik" },
  { name: "Dış Ticaret", short: "Dış Ticaret", group: "Dış Ticaret" },
  { name: "Bankacılık ve Sigortacılık", short: "Bankacılık", group: "Finans-Bankacılık ve Sigortacılık" },
  { name: "Muhasebe ve Vergi Uygulamaları", short: "Muhasebe", group: "Muhasebe ve Vergi" },
  { name: "Turizm ve Otel İşletmeciliği", short: "Turizm", group: "Otel, Lokanta ve İkram Hizmetleri" },
];


export const PROGRAM_NAMES = PROGRAMLAR.map((p) => p.name);

export const SINIFLAR = [1, 2, 3, 4];

export function programOf(name) {
  return PROGRAMLAR.find((p) => p.name === name) ?? PROGRAMLAR[0];
}

export const SEKTORLER = [
  "Bilişim ve Yazılım",
  "Siber Güvenlik ve Bilgi Teknolojileri",
  "Yapay Zekâ ve Veri Bilimi",
  "Mobilya ve İmalat",
  "Muhasebe ve Mali Müşavirlik",
  "Turizm ve Konaklama",
  "Dış Ticaret ve Lojistik",
  "Finans ve Sigorta",
  "Büro Hizmetleri",
  "Perakende ve Ticaret",
  "Eğitim",
];

export const YETKINLIKLER = [
  "Excel",
  "Ön Muhasebe",
  "E-Fatura",
  "Muhasebe Yazılımı",
  "Python",
  "JavaScript",
  "TypeScript",
  "Java",
  "C#",
  "C++",
  "PHP",
  "React",
  "Node.js",
  "ASP.NET",
  "Flutter",
  "Mobil Uygulama Geliştirme",
  "Web Tasarım",
  "HTML / CSS",
  "REST API",
  "SQL",
  "Veri Tabanı Yönetimi",
  "Git / GitHub",
  "Linux",
  "Docker / Kubernetes",
  "CI/CD",
  "Bulut Bilişim (AWS / Azure)",
  "Ağ Yönetimi",
  "Siber Güvenlik",
  "Ağ Güvenliği",
  "Bilgi Güvenliği",
  "Penetrasyon Testi",
  "Siber Olay Yönetimi (SOC)",
  "Kriptografi",
  "Yapay Zekâ / Makine Öğrenmesi",
  "Veri Analitiği",
  "Teknik Destek",
  "Ofis Programları",
  "Dosyalama",
  "Arşivleme",
  "İngilizce Yazışma",
  "Müşteri İlişkileri",
  "Ön Rezervasyon",
  "Otel Otomasyonu",
  "İkram Servisi",
  "Gümrük Mevzuatı",
  "İhracat Operasyonu",
  "Finansal Analiz",
  "Sigorta Ürünleri",
  "Kasa İşlemleri",
  "Sosyal Medya Yönetimi",
];

export const IMKANLAR = [
  "Yemek",
  "Servis",
  "Asgari Ücret",
  "Prim",
  "SGK",
  "Eğitim Desteği",
  "Bilgisayar",
  "İşe Alım Fırsatı",
];

export const SEVIYELER = ["Başlangıç", "Orta", "İyi", "İleri"];

export const WORK_MODES = {
  ofis: "Ofis (İşletmede)",
  hibrit: "Hibrit",
  uzaktan: "Uzaktan",
};

export const DERS_YILI = "2026-2027";

export const DONEMLER = ["2026-2027 Güz", "2026-2027 Bahar", "2027 Yaz"];


export const ROL_ETIKET = {
  student: "Öğrenci",
  company: "İşletme",
  commission: "Staj Komisyonu",
  tso: "Devrek TSO",
  admin: "Admin",
};

export const ROL_YOL = {
  student: "/ogrenci",
  company: "/isletme",
  commission: "/komisyon",
  tso: "/tso",
  admin: "/admin",
};

export const BASVURU_DURUM = {
  gonderildi: { label: "Gönderildi", tone: "info" },
  inceleniyor: { label: "İnceleniyor", tone: "warning" },
  mulakat: { label: "Mülakat", tone: "accent" },
  teklif: { label: "Teklif Verildi", tone: "accent" },
  kabul: { label: "Kabul Edildi", tone: "success" },
  reddedildi: { label: "Reddedildi", tone: "danger" },
  geri_cekildi: { label: "Geri Çekildi", tone: "muted" },
};

export const ILAN_DURUM = {
  taslak: { label: "Taslak", tone: "muted" },
  onay_bekliyor: { label: "Onay Bekliyor", tone: "warning" },
  yayinda: { label: "Yayında", tone: "success" },
  reddedildi: { label: "Reddedildi", tone: "danger" },
  kapandi: { label: "Kapandı", tone: "muted" },
};

export const YERLESIM_DURUM = {
  komisyon_bekliyor: { label: "Komisyon Onayı Bekliyor", tone: "warning" },
  onaylandi: { label: "Komisyon Onaylı", tone: "info" },
  sgk_tamam: { label: "SGK Tamamlandı", tone: "accent" },
  tamamlandi: { label: "Staj Tamamlandı", tone: "success" },
  iptal: { label: "İptal", tone: "danger" },
};

export const ISLETME_DURUM = {
  beklemede: { label: "Doğrulama Bekliyor", tone: "warning" },
  onaylandi: { label: "TSO Onaylı", tone: "success" },
  reddedildi: { label: "Reddedildi", tone: "danger" },
};

export const RAPOR_DURUM = {
  gonderildi: { label: "İnceleme Bekliyor", tone: "warning" },
  onaylandi: { label: "Onaylandı", tone: "success" },
  revizyon: { label: "Revizyon İstendi", tone: "danger" },
};
