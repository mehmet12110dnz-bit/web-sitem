import { one, execute } from "./db.mjs";

export const CONTRACTS = [
  {
    version: "kvkk",
    title: "KVKK Aydınlatma Metni",
    content: `6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında aydınlatma.

Bu platform, Devrek MYO öğrencileri ile Devrek TSO üyesi işletmeleri arasında yapılan staj arama,
başvuru ve staj yeri süreci için gerekli kişisel verileri işler. Kişisel verileriniz; ad, e-posta
adresi, öğrenci numarası, iletişim bilgileri, yetkinlikler ve stajla ilgili bilgilerinizi kapsar.

Verileriniz, açık rıza ile yalnızca kayıt, profil tamamlama, staj ilanı eşleştirme, başvuru,
teklif ve staj defteri süreçlerinin yürütülmesi amacıyla işlenir. Verileriniz üçüncü
taraflara, reklam veya pazarlama amacıyla hiçbir zaman satılmaz veya paylaşılmaz.`,
  },
  {
    version: "staj",
    title: "Staj Sözleşmesi Taslağı",
    content: `Devrek MYO – Devrek TSO Ortaklık Sözleşmesi (Staj Sözleşmesi Taslağı)

1. Taraflar: Staj yapacak öğrenci ve staj yapılan işletme.
2. Sözleşme kapsamı: Staj süresi boyunca işletme tarafından sağlanan görevler, çalışma saatleri,
SGK tescil süreçleri ve Devrek MYO staj komisyonu onayı gerektiren diğer şartlar.
3. Sözleşme süresi: Staj başlangıç tarihinden itibaren belirlenen staj süresi boyunca geçerlidir.
4. Ödeme: Staj süresi boyunca belirlenen ücret ve yemek/servis hakkı şartları işletme tarafından belirlenir.
5. Gizlilik: Staj süresince işletme ve öğrenci arasında gizlilik yükümlülüğü geçerlidir.
6. İptal: Taraflardan herhangi biri sözleşmeyi feshederse taraflar haklı ölçüde haklarını kullanır.
7. Bu metin, platformun kayıt ve onay aşamasında kullanılan sözleşme taslağıdır.`,
  },
];

export async function ensureContracts() {
  for (const contract of CONTRACTS) {
    const existing = await one("SELECT id FROM contracts WHERE version = $1", [contract.version]);
    if (!existing) {
      await execute("INSERT INTO contracts (version, title, content) VALUES ($1, $2, $3)", [
        contract.version, contract.title, contract.content,
      ]);
    }
  }
}

export async function recordContractAcceptance(userId, version, ip, userAgent) {
  const contract = await one("SELECT id FROM contracts WHERE version = $1", [version]);
  if (!contract) return;
  await execute(
    "INSERT INTO contract_acceptances (user_id, contract_id, ip_address, user_agent) VALUES ($1, $2, $3, $4)",
    [userId, contract.id, ip, userAgent],
  );
}
