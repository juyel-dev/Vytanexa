import Link from 'next/link';
import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireReadData } from '@/lib/admin-read';
import { ADMIN_PAGE_SIZE, clampAdminPage, getAdminPageRange, parseAdminPage } from '@/lib/admin-pagination';
import { AdminPagination } from '@/components/ui/AdminPagination';
import { checkDoctor, checkHospital, healthScore, urgency, ISSUES, ISSUE_KEYS, type ChamberRow, type IssueKey } from '@/lib/data-health';

export const dynamic = 'force-dynamic';

/** PostgREST caps a response (1000 rows by default), so read in batches. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const res = await page(rows.length, rows.length + 999);
    const batch = requireReadData(res.data, res.error);
    if (batch.length === 0) return rows;
    rows.push(...batch);
  }
}

const TONE = {
  high: 'border-l-emergency-500',
  medium: 'border-l-accent-500',
  low: 'border-l-neutral-300',
} as const;

export default async function DataHealthPage(props: { searchParams: Promise<{ issue?: string; page?: string }> }) {
  const searchParams = await props.searchParams;
  await requireRole('admin');
  const db = createServiceRoleClient();
  // Session validity is judged on the IST calendar date.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  const [doctors, hospitals, chambers, sessions] = await Promise.all([
    readAll((a, b) => db.from('doctors').select('id, slug, name_translations, photo_url, bio_translations, degree, registration_no, verification_status').is('deleted_at', null).order('id').range(a, b)),
    readAll((a, b) => db.from('hospitals').select('id, slug, name_translations, phone, verification_status, cover_image_url, description_translations, latitude, longitude, map_link').is('deleted_at', null).order('id').range(a, b)),
    readAll((a, b) => db.from('chambers').select('id, doctor_id, phone, latitude, longitude, map_link').is('deleted_at', null).eq('is_active', true).order('id').range(a, b)),
    readAll((a, b) => db.from('chamber_sessions').select('chamber_id').eq('is_active', true).lte('effective_from', today).gte('effective_to', today).order('id').range(a, b)),
  ]);

  const byDoctor = new Map<string, ChamberRow[]>();
  for (const c of chambers as unknown as ChamberRow[]) byDoctor.set(c.doctor_id, [...(byDoctor.get(c.doctor_id) ?? []), c]);
  const withHours = new Set((sessions as unknown as { chamber_id: string }[]).map((s) => s.chamber_id));

  const doctorRecords = (doctors as unknown as Parameters<typeof checkDoctor>[0][]).map((d) => checkDoctor(d, byDoctor.get(d.id) ?? [], withHours));
  const hospitalRecords = (hospitals as unknown as Parameters<typeof checkHospital>[0][]).map(checkHospital);
  const all = [...doctorRecords, ...hospitalRecords];

  const issue = ISSUE_KEYS.includes(searchParams.issue as IssueKey) ? (searchParams.issue as IssueKey) : undefined;
  const matches = all
    .filter((r) => (issue ? r.issues.includes(issue) : r.issues.length > 0))
    .sort((a, b) => urgency(b) - urgency(a) || a.name.localeCompare(b.name, 'bn'));
  const page = clampAdminPage(parseAdminPage(searchParams.page), matches.length);
  const { from, to } = getAdminPageRange(page);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">তথ্যের স্বাস্থ্য</h1>
        <p className="mt-1 text-admin-body text-neutral-500">
          ডাক্তার: {healthScore(doctorRecords) ?? '–'}% ঠিক আছে, হাসপাতাল: {healthScore(hospitalRecords) ?? '–'}% ঠিক আছে (ছোট সমস্যা বাদে)
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ISSUE_KEYS.map((key) => (
          <li key={key}>
            <Link
              href={issue === key ? '/data-health' : `/data-health?issue=${key}`}
              aria-current={issue === key ? 'true' : undefined}
              className={`flex min-h-16 items-center justify-between gap-3 rounded-md border border-l-4 border-admin-border px-4 py-3 hover:bg-neutral-50 ${TONE[ISSUES[key].severity]} ${issue === key ? 'bg-brand-100' : 'bg-white'}`}
            >
              <span className="text-admin-body text-neutral-700">{ISSUES[key].label}</span>
              <span className="text-admin-h1 tabular-nums text-neutral-900">{all.filter((r) => r.issues.includes(key)).length}</span>
            </Link>
          </li>
        ))}
      </ul>

      {matches.length === 0 ? (
        <p className="text-admin-body text-neutral-500">
          {all.length === 0 ? 'এখনও কোনো ডাক্তার বা হাসপাতাল যোগ করা হয়নি।' : 'এখানে ঠিক করার মতো কিছু নেই।'}
        </p>
      ) : (
        <ul className="divide-y divide-admin-border rounded-md border border-admin-border bg-white">
          {matches.slice(from, to + 1).map((r) => (
            <li key={`${r.kind}-${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-admin-body font-semibold text-neutral-900">{r.name}</p>
                <p className="text-admin-small text-neutral-500">
                  {r.kind === 'doctor' ? 'ডাক্তার' : 'হাসপাতাল'}: {r.issues.map((k) => ISSUES[k].label).join(', ')}
                </p>
              </div>
              <Link href={`/${r.kind}s/${r.id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-admin-border px-4 text-admin-body text-brand-600 hover:bg-neutral-50">
                ঠিক করুন
              </Link>
            </li>
          ))}
        </ul>
      )}

      <AdminPagination basePath="/data-health" currentPage={page} totalItems={matches.length} pageSize={ADMIN_PAGE_SIZE} query={{ issue }} />
    </div>
  );
}
