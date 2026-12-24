import { programOf } from "./constants.mjs";

export function matchScore(student, posting) {
  const factors = [];
  const program = programOf(posting.department);
  const studentProgram = programOf(student.program);
  let deptPoints = 8;
  let deptDetail = "Bölüm dışı başvuru — komisyon değerlendirmesi gerekir";
  if (student.program === posting.department) {
    deptPoints = 40;
    deptDetail = "Bölüm ve program birebir uyumlu";
  } else if (studentProgram.group === program.group) {
    deptPoints = 26;
    deptDetail = "Aynı mesleki alan grubunda yer alıyor";
  }
  factors.push({ label: "Bölüm Uyumu", points: deptPoints, max: 40, detail: deptDetail });

  let skillPoints = 10;
  let skillDetail = "İlan özelinde yetkinlik şartı belirtilmemiş";
  if (posting.skills.length > 0) {
    const owned = new Set(student.skills.map((s) => s.toLocaleLowerCase("tr")));
    const matched = posting.skills.filter((s) => owned.has(s.toLocaleLowerCase("tr")));
    skillPoints = Math.round((matched.length / posting.skills.length) * 30);
    skillDetail = matched.length > 0
      ? `${matched.length}/${posting.skills.length} aranan yetkinlik karşılanıyor: ${matched.join(", ")}`
      : "Aranan yetkinliklerin hiçbiri profilde tanımlı değil";
  }
  factors.push({ label: "Yetkinlik Örtüşmesi", points: skillPoints, max: 30, detail: skillDetail });

  const gpa = Number(student.gpa || 0);
  const gpaPoints = gpa >= 3.5 ? 15 : gpa >= 3 ? 12 : gpa >= 2.5 ? 8 : 4;
  factors.push({ label: "Akademik Başarı", points: gpaPoints, max: 15, detail: `Not ortalaması ${gpa.toFixed(2)}` });

  const hasEnglish = student.languages.some((l) => l.name.toLocaleLowerCase("tr").includes("ingilizce") && l.level !== "Başlangıç");
  factors.push({ label: "Yabancı Dil", points: hasEnglish ? 10 : 0, max: 10, detail: hasEnglish ? "İngilizce yetkinliği tanımlı" : "İngilizce yetkinliği tanımlı değil" });

  const completionPoints = student.profile_completion >= 80 ? 5 : student.profile_completion >= 50 ? 3 : 0;
  factors.push({ label: "Profil Doluluğu", points: completionPoints, max: 5, detail: `Profil tamamlanma oranı %${student.profile_completion}` });

  const score = Math.min(100, factors.reduce((sum, f) => sum + f.points, 0));
  const level = score >= 85 ? "Mükemmel" : score >= 70 ? "Güçlü" : score >= 50 ? "Uygun" : "Düşük";
  return { score, factors, level };
}
export function matchTone(score) {
  return score >= 85 ? "success" : score >= 70 ? "accent" : score >= 50 ? "warning" : "muted";
}
