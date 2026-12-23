/**
 * Data Health checks (Phase 1): pure functions, no DB access, so they are unit-testable.
 * Regular hours come from chamber_sessions; chambers.schedule is a legacy cache (#289).
 */
export type Severity = 'high' | 'medium' | 'low';

export const ISSUES = {
  no_chamber: { severity: 'high', label: 'কোনো active chamber নেই' },
  no_hours: { severity: 'high', label: 'আজকের হিসেবে chamber-এর schedule নেই' },
  bad_phone: { severity: 'high', label: 'ফোন নম্বরের format ভুল' },
  unverified: { severity: 'medium', label: 'যাচাই বাকি (pending)' },
  no_map: { severity: 'medium', label: 'Map location নেই' },
  no_photo: { severity: 'low', label: 'ছবি নেই' },
  no_bio: { severity: 'low', label: 'পরিচিতি (bio) নেই' },
  no_degree: { severity: 'low', label: 'Degree নেই' },
  no_registration: { severity: 'low', label: 'Registration number নেই' },
} as const satisfies Record<string, { severity: Severity; label: string }>;

export type IssueKey = keyof typeof ISSUES;
export const ISSUE_KEYS = Object.keys(ISSUES) as IssueKey[];

type Text = Record<string, unknown> | null;
type MapFields = { latitude: number | null; longitude: number | null; map_link: string | null };

export type ChamberRow = MapFields & { id: string; doctor_id: string; phone: string | null };
export type DoctorRow = {
  id: string; slug: string; name_translations: Text; photo_url: string | null; bio_translations: Text;
  degree: string[] | null; registration_no: string | null; verification_status: string;
};
export type HospitalRow = MapFields & {
  id: string; slug: string; name_translations: Text; phone: string | null; verification_status: string;
  cover_image_url: string | null; description_translations: Text;
};
export type HealthRecord = { id: string; kind: 'doctor' | 'hospital'; name: string; issues: IssueKey[] };

/** Lenient Indian phone check: 10 digits (after +91 / 0), or a 1800 toll-free number. */
export function isValidPhone(value: string | null): boolean {
  const parts = (value ?? '').split(/[,/;]/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 && parts.every((part) => {
    if (!/^\+?[\d\s()-]+$/.test(part)) return false;
    let digits = part.replace(/\D/g, '');
    if (/^1800\d{6,7}$/.test(digits)) return true;
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return /^[1-9]\d{9}$/.test(digits);
  });
}

const filled = (v: unknown): boolean => typeof v === 'string' && v.trim() !== '';
const hasText = (t: Text): boolean => Object.values(t ?? {}).some(filled);
const hasMap = (m: MapFields): boolean => filled(m.map_link) || (m.latitude != null && m.longitude != null);
const nameOf = (t: Text, slug: string): string => [t?.bn, t?.en].find(filled) as string | undefined ?? slug;

export function checkDoctor(d: DoctorRow, chambers: ChamberRow[], chambersWithHours: Set<string>): HealthRecord {
  const issues: IssueKey[] = [];
  if (chambers.length === 0) issues.push('no_chamber');
  if (chambers.some((c) => !chambersWithHours.has(c.id))) issues.push('no_hours');
  if (chambers.some((c) => !isValidPhone(c.phone))) issues.push('bad_phone');
  if (d.verification_status === 'pending') issues.push('unverified');
  if (chambers.some((c) => !hasMap(c))) issues.push('no_map');
  if (!filled(d.photo_url)) issues.push('no_photo');
  if (!hasText(d.bio_translations)) issues.push('no_bio');
  if (!d.degree?.some(filled)) issues.push('no_degree');
  if (!filled(d.registration_no)) issues.push('no_registration');
  return { id: d.id, kind: 'doctor', name: nameOf(d.name_translations, d.slug), issues };
}

export function checkHospital(h: HospitalRow): HealthRecord {
  const issues: IssueKey[] = [];
  if (!isValidPhone(h.phone)) issues.push('bad_phone');
  if (h.verification_status === 'pending') issues.push('unverified');
  if (!hasMap(h)) issues.push('no_map');
  if (!filled(h.cover_image_url)) issues.push('no_photo');
  if (!hasText(h.description_translations)) issues.push('no_bio');
  return { id: h.id, kind: 'hospital', name: nameOf(h.name_translations, h.slug), issues };
}

const RANK: Record<Severity, number> = { high: 100, medium: 10, low: 1 };
export const urgency = (r: HealthRecord): number => r.issues.reduce((sum, k) => sum + RANK[ISSUES[k].severity], 0);

/** Percentage of records with no high or medium issue; null when there are no records. */
export function healthScore(records: HealthRecord[]): number | null {
  if (records.length === 0) return null;
  const ok = records.filter((r) => r.issues.every((k) => ISSUES[k].severity === 'low')).length;
  return Math.floor((ok / records.length) * 100);
}
