import { query as dbQuery, one as dbOne } from "./db.mjs";
import { matchScore } from "./matching.mjs";
import { average, parseJSON, parseList } from "./utils.mjs";

async function all(sql, ...params) { return dbQuery(sql, params); }
async function one(sql, ...params) { return dbOne(sql, params); }
async function num(sql, ...params) { return (await one(sql, ...params))?.c ?? 0; }

function mapStudent(row) {
  return row ? {
    ...row,
    skills: parseList(row.skills),
    languages: parseJSON(row.languages, []),
    certificates: parseList(row.certificates),
    interests: parseList(row.interests),
  } : undefined;
}
function mapPosting(row) {
  return row ? { ...row, skills: parseList(row.skills), benefits: parseList(row.benefits) } : undefined;
}
function mapApplication(row) {
  return row ? { ...row, student_skills: parseList(row.student_skills) } : undefined;
}
function mapPlacement(row) {
  return row ? { ...row, student_skills: parseList(row.student_skills) } : undefined;
}

const APP_SELECT = `SELECT a.*, p.title AS posting_title, p.department AS posting_department, p.company_id,
  c.name AS company_name, c.logo_color AS company_logo,
  u.name AS student_name, s.student_no, s.program AS student_program, s.gpa AS student_gpa, s.skills AS student_skills,
  pl.status AS placement_status, pl.id AS placement_id`;
const APP_JOINS = `FROM applications a
  JOIN postings p ON p.id = a.posting_id
  JOIN companies c ON c.id = p.company_id
  JOIN students s ON s.id = a.student_id
  JOIN users u ON u.id = s.user_id
  LEFT JOIN placements pl ON pl.application_id = a.id`;
const PLACEMENT_SELECT = `SELECT pl.*, u.name AS student_name, s.student_no, s.program AS student_program, s.gpa AS student_gpa,
  s.skills AS student_skills, c.name AS company_name, c.logo_color AS company_logo,
  p.title AS posting_title, p.period AS posting_period`;

export async function getLandingStats() {
  const companies = await num("SELECT COUNT(*) AS c FROM companies WHERE verified = 'onaylandi'");
  const postings = await num("SELECT COUNT(*) AS c FROM postings WHERE status = 'yayinda'");
  const students = await num("SELECT COUNT(*) AS c FROM students");
  const placements = await num("SELECT COUNT(*) AS c FROM placements WHERE status IN ('sgk_tamam', 'tamamlandi')");
  const evaluations = await all("SELECT * FROM evaluations");
  const satisfaction = Math.round((average(evaluations.map((e) => (e.punctuality + e.quality + e.learning + e.communication) / 4)) / 5) * 100);
  const completed = await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'tamamlandi'");
  const employed = await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'tamamlandi' AND employed = 1");
  return { companies, postings, students, placements, satisfaction, employmentRate: completed ? Math.round((employed / completed) * 100) : 0 };
}

export const getStudentByUserId = async (id) => mapStudent(await one("SELECT * FROM students WHERE user_id = $1", id));
export const getStudentById = async (id) => mapStudent(await one("SELECT * FROM students WHERE id = $1", id));
export const getCompanyByUserId = async (id) => one("SELECT * FROM companies WHERE user_id = $1", id);
export const getCompanyById = async (id) => one("SELECT * FROM companies WHERE id = $1", id);
export const getReportsForPlacement = async (id) => all("SELECT * FROM weekly_reports WHERE placement_id = $1 ORDER BY week_no ASC", id);
export const getEvaluations = async (id) => all("SELECT * FROM evaluations WHERE placement_id = $1 ORDER BY created_at ASC", id);
export const getNotifications = async (id) => all("SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", id);
export const getUnreadCount = async (id) => num("SELECT COUNT(*) AS c FROM notifications WHERE user_id = $1 AND is_read = 0", id);

export async function getPostingsForStudent(student, filters = {}) {
  let sql = `SELECT p.*, c.name AS company_name, c.sector AS company_sector, c.verified AS company_verified,
    c.district AS company_district, c.logo_color AS company_logo, c.about AS company_about, c.address AS company_address,
    (SELECT COUNT(*) FROM applications a WHERE a.posting_id = p.id AND a.status = 'kabul') AS accepted
    FROM postings p JOIN companies c ON c.id = p.company_id
    WHERE p.status = 'yayinda' AND c.verified = 'onaylandi'`;
  const params = [];
  if (filters.department) { sql += " AND p.department = $" + (params.push(filters.department)); }
  if (filters.sector) { sql += " AND c.sector = $" + (params.push(filters.sector)); }
  if (filters.search) {
    const q = `%${filters.search}%`;
    sql += ` AND (p.title LIKE $${params.push(q)} OR p.description LIKE $${params.push(q)} OR c.name LIKE $${params.push(q)})`;
  }
  sql += " ORDER BY p.created_at DESC";
  const rows = (await all(sql, ...params)).map((row) => {
    const posting = mapPosting(row);
    return { ...posting, match: matchScore(student, posting) };
  });
  const result = filters.onlyMatching ? rows.filter((p) => p.department === student.program) : rows;
  return result.sort((a, b) => b.match.score - a.match.score);
}

export async function getPostingWithCompany(id) {
  const row = await one(
    `SELECT p.*, c.name AS company_name, c.sector AS company_sector, c.verified AS company_verified,
      c.district AS company_district, c.logo_color AS company_logo, c.about AS company_about,
      c.address AS company_address, c.website AS company_website, c.contact_name AS company_contact,
      (SELECT COUNT(*) FROM applications a WHERE a.posting_id = p.id AND a.status = 'kabul') AS accepted
     FROM postings p JOIN companies c ON c.id = p.company_id WHERE p.id = $1`, id);
  return mapPosting(row);
}
export async function getStudentApplications(studentId) {
  return (await all(`${APP_SELECT} ${APP_JOINS} WHERE a.student_id = $1 ORDER BY a.created_at DESC`, studentId)).map(mapApplication);
}
export async function getApplicationById(id) {
  return mapApplication(await one(`${APP_SELECT} ${APP_JOINS} WHERE a.id = $1`, id));
}
export async function getStudentPlacements(studentId) {
  return (await all(`${PLACEMENT_SELECT} FROM placements pl
    JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = pl.company_id JOIN postings p ON p.id = pl.posting_id
    WHERE pl.student_id = $1 ORDER BY pl.created_at DESC`, studentId)).map(mapPlacement);
}
export async function getPlacementById(id) {
  return mapPlacement(await one(`${PLACEMENT_SELECT} FROM placements pl
    JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = pl.company_id JOIN postings p ON p.id = pl.posting_id
    WHERE pl.id = $1`, id));
}
export async function getCompanyPostings(companyId) {
  return (await all(`SELECT p.*,
    (SELECT COUNT(*) FROM applications a WHERE a.posting_id = p.id) AS application_count,
    (SELECT COUNT(*) FROM applications a WHERE a.posting_id = p.id AND a.status = 'kabul') AS accepted
    FROM postings p WHERE p.company_id = $1 ORDER BY p.created_at DESC`, companyId)).map(mapPosting);
}
export async function getCompanyApplications(companyId) {
  return (await all(`SELECT a.*, p.title AS posting_title, p.department AS posting_department, p.company_id,
    c.name AS company_name, c.logo_color AS company_logo,
    u.name AS student_name, s.student_no, s.program AS student_program, s.gpa AS student_gpa, s.skills AS student_skills
    FROM applications a JOIN postings p ON p.id = a.posting_id JOIN companies c ON c.id = p.company_id
    JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
    WHERE p.company_id = $1 ORDER BY a.created_at DESC`, companyId)).map(mapApplication);
}
export async function getCompanyPlacements(companyId) {
  return (await all(`${PLACEMENT_SELECT} FROM placements pl
    JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = pl.company_id JOIN postings p ON p.id = pl.posting_id
    WHERE pl.company_id = $1 ORDER BY pl.created_at DESC`, companyId)).map(mapPlacement);
}
export const getPendingPostings = async () => (await all(`SELECT p.*, c.name AS company_name, c.sector AS company_sector,
  c.verified AS company_verified, c.district AS company_district, c.logo_color AS company_logo, c.about AS company_about
  FROM postings p JOIN companies c ON c.id = p.company_id WHERE p.status = 'onay_bekliyor' ORDER BY p.created_at ASC`)).map(mapPosting);
export const getAllPostings = async () => (await all(`SELECT p.*, c.name AS company_name, c.sector AS company_sector,
  c.verified AS company_verified, c.district AS company_district, c.logo_color AS company_logo, c.about AS company_about
  FROM postings p JOIN companies c ON c.id = p.company_id
  ORDER BY CASE p.status WHEN 'onay_bekliyor' THEN 0 WHEN 'yayinda' THEN 1 ELSE 2 END, p.created_at DESC`)).map(mapPosting);
export async function getPlacements(filters = {}) {
  let sql = `${PLACEMENT_SELECT} FROM placements pl
    JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = pl.company_id JOIN postings p ON p.id = pl.posting_id`;
  const params = [];
  if (filters.status) sql += ` WHERE pl.status = $${params.push(filters.status)}`;
  sql += " ORDER BY pl.created_at DESC";
  return (await all(sql, ...params)).map(mapPlacement);
}
export const getReportQueue = async () => all(`SELECT r.*, u.name AS student_name, c.name AS company_name, s.program AS student_program
  FROM weekly_reports r JOIN placements pl ON pl.id = r.placement_id
  JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
  JOIN companies c ON c.id = pl.company_id WHERE r.status = 'gonderildi' ORDER BY r.created_at ASC`);
export async function getAllReports(limit = 60) {
  return all(`SELECT r.*, u.name AS student_name, c.name AS company_name, s.program AS student_program
    FROM weekly_reports r JOIN placements pl ON pl.id = r.placement_id
    JOIN students s ON s.id = pl.student_id JOIN users u ON u.id = s.user_id
    JOIN companies c ON c.id = pl.company_id
    ORDER BY CASE r.status WHEN 'gonderildi' THEN 0 WHEN 'revizyon' THEN 1 ELSE 2 END, r.created_at DESC LIMIT $1`, limit);
}
export const getCompanies = async () => all(`SELECT c.*,
  (SELECT COUNT(*) FROM postings p WHERE p.company_id = c.id) AS posting_count,
  (SELECT COUNT(*) FROM applications a JOIN postings p ON p.id = a.posting_id WHERE p.company_id = c.id) AS application_count
  FROM companies c ORDER BY CASE c.verified WHEN 'beklemede' THEN 0 WHEN 'onaylandi' THEN 1 ELSE 2 END, c.name ASC`);

export async function getCommissionStats() {
  return {
    pendingPostings: await num("SELECT COUNT(*) AS c FROM postings WHERE status = 'onay_bekliyor'"),
    pendingPlacements: await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'komisyon_bekliyor'"),
    pendingSgk: await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'onaylandi'"),
    pendingReports: await num("SELECT COUNT(*) AS c FROM weekly_reports WHERE status = 'gonderildi'"),
    activeStudents: await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'sgk_tamam'"),
    totalPlacements: await num("SELECT COUNT(*) AS c FROM placements WHERE status != 'iptal'"),
  };
}
export async function getTsoStats() {
  const pendingCompanies = await num("SELECT COUNT(*) AS c FROM companies WHERE verified = 'beklemede'");
  const approvedCompanies = await num("SELECT COUNT(*) AS c FROM companies WHERE verified = 'onaylandi'");
  const totalPlacements = await num("SELECT COUNT(*) AS c FROM placements WHERE status IN ('sgk_tamam', 'tamamlandi')");
  const completed = await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'tamamlandi'");
  const employed = await num("SELECT COUNT(*) AS c FROM placements WHERE status = 'tamamlandi' AND employed = 1");
  const evaluations = await all("SELECT * FROM evaluations WHERE evaluator = 'isletme'");
  const satisfaction = Math.round(average(evaluations.map((e) => (e.punctuality + e.quality + e.learning + e.communication) / 4)) * 20);
  const applications = await num("SELECT COUNT(*) AS c FROM applications");
  const accepted = await num("SELECT COUNT(*) AS c FROM applications WHERE status = 'kabul'");
  const programRows = await all("SELECT s.program AS program, COUNT(DISTINCT s.id) AS total FROM students s GROUP BY s.program");
  const placedRows = await all("SELECT s.program AS program, COUNT(DISTINCT pl.student_id) AS total FROM placements pl JOIN students s ON s.id = pl.student_id WHERE pl.status != 'iptal' GROUP BY s.program");
  const programPlacement = programRows.map((row) => {
    const placed = placedRows.find((p) => p.program === row.program)?.total ?? 0;
    return { program: row.program, total: row.total, placed, rate: row.total ? Math.round((placed / row.total) * 100) : 0 };
  });
  const sectors = await all("SELECT c.sector AS sector, COUNT(*) AS total FROM placements pl JOIN companies c ON c.id = pl.company_id WHERE pl.status != 'iptal' GROUP BY c.sector ORDER BY total DESC");
  const companySatisfaction = (await all(`SELECT c.name AS name,
    AVG((e.punctuality + e.quality + e.learning + e.communication) / 4.0) AS score, COUNT(*) AS count
    FROM evaluations e JOIN placements pl ON pl.id = e.placement_id JOIN companies c ON c.id = pl.company_id
    WHERE e.evaluator = 'isletme' GROUP BY c.id ORDER BY score DESC`)).map((r) => ({ ...r, score: Math.round(r.score * 20) }));
  const topCompanies = await all(`SELECT c.name AS name, c.sector AS sector,
    (SELECT COUNT(*) FROM applications a JOIN postings p ON p.id = a.posting_id WHERE p.company_id = c.id) AS applications,
    (SELECT COUNT(*) FROM placements pl WHERE pl.company_id = c.id) AS placements
    FROM companies c WHERE c.verified = 'onaylandi' ORDER BY applications DESC LIMIT 5`);
  return { pendingCompanies, approvedCompanies, totalPlacements, satisfaction,
    employmentRate: completed ? Math.round((employed / completed) * 100) : 0,
    applicationConversion: applications ? Math.round((accepted / applications) * 100) : 0,
    programPlacement, sectors, companySatisfaction, topCompanies };
}

export async function getStudentDashboard(studentId) {
  const student = await getStudentById(studentId);
  const applications = await getStudentApplications(studentId);
  const placements = await getStudentPlacements(studentId);
  const active = placements.find((p) => p.status === "sgk_tamam");
  const reports = active ? await getReportsForPlacement(active.id) : [];
  const pendingApps = applications.filter((a) => ["gonderildi", "inceleniyor", "mulakat", "teklif"].includes(a.status));
  return { student, applications, placements, active, reports, pendingApps };
}
export async function getCompanyDashboard(companyId) {
  const postings = await getCompanyPostings(companyId);
  const applications = await getCompanyApplications(companyId);
  const placements = await getCompanyPlacements(companyId);
  return { postings, applications, placements,
    activePostings: postings.filter((p) => p.status === "yayinda").length,
    newApplications: applications.filter((a) => a.status === "gonderildi").length,
    interns: placements.filter((p) => p.status === "sgk_tamam") };
}
