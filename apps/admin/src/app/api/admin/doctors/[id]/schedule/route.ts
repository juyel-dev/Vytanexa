import { NextResponse } from 'next/server';
import { requireRoleApi } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { writeAudit } from '@/lib/audit';
import { isoWeekday, istToday, scheduleActionSchema, toMinutes } from '@/lib/admin-schedule';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
type DbError = { code?: string; message: string } | null;
/** 23P01 = the doctor-wide overlap constraint. */
const dbFail = (e: NonNullable<DbError>) =>
  e.code === '23P01' ? fail('এই সময়ে ডাক্তারের আরেকটি সময়সূচি আছে', 409) : fail('সংরক্ষণ করা যায়নি: ' + e.message, 500);

export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const { id: doctorId } = await props.params;
  const guard = await requireRoleApi('admin');
  if ('error' in guard) return guard.error;
  const parsed = scheduleActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail('তথ্য সঠিক নয়');
  const input = parsed.data;
  const db = createServiceRoleClient();
  const today = istToday();

  const { data: doctor } = await db.from('doctors').select('id').eq('id', doctorId).is('deleted_at', null).maybeSingle();
  if (!doctor) return fail('ডাক্তার খুঁজে পাওয়া যায়নি', 404);

  /** The session must belong to this doctor. */
  const findSession = async (sessionId: string) =>
    (await db.from('chamber_sessions').select('*').eq('id', sessionId).eq('doctor_id', doctorId).eq('is_active', true).maybeSingle()).data;

  let before: unknown = null;
  let error: DbError = null;

  switch (input.action) {
    case 'save_session': {
      const start_min = toMinutes(input.start);
      const end_min = toMinutes(input.end);
      if (end_min <= start_min) return fail('শেষের সময় শুরুর পরে হতে হবে');
      if (input.to < input.from) return fail('শেষ তারিখ শুরুর তারিখের আগে হতে পারে না');
      const { data: chamber } = await db.from('chambers').select('id').eq('id', input.chamberId).eq('doctor_id', doctorId).is('deleted_at', null).maybeSingle();
      if (!chamber) return fail('চেম্বার খুঁজে পাওয়া যায়নি', 404);
      const row = { doctor_id: doctorId, chamber_id: input.chamberId, start_min, end_min, effective_from: input.from, effective_to: input.to };
      if (input.sessionId) {
        before = await findSession(input.sessionId);
        if (!before) return fail('সময়সূচি খুঁজে পাওয়া যায়নি', 404);
        if (input.weekdays.length !== 1) return fail('সম্পাদনার সময় একটি দিন বাছুন');
        error = (await db.from('chamber_sessions').update({ ...row, weekday: input.weekdays[0]! } as never).eq('id', input.sessionId)).error;
      } else {
        // One statement, so either every chosen day is added or none.
        error = (await db.from('chamber_sessions').insert(input.weekdays.map((weekday) => ({ ...row, weekday })) as never)).error;
      }
      break;
    }
    case 'delete_session': {
      before = await findSession(input.sessionId);
      if (!before) return fail('সময়সূচি খুঁজে পাওয়া যায়নি', 404);
      error = (await db.from('chamber_sessions').delete().eq('id', input.sessionId)).error;
      break;
    }
    case 'cancel_date': {
      const s = await findSession(input.sessionId);
      if (!s) return fail('সময়সূচি খুঁজে পাওয়া যায়নি', 404);
      if (input.date < today || isoWeekday(input.date) !== s.weekday || input.date < s.effective_from || input.date > s.effective_to) {
        return fail('এই তারিখে ওই সময়সূচিটি চলে না');
      }
      error = (await db.from('chamber_session_exceptions').insert({ doctor_id: doctorId, session_id: s.id, on_date: input.date, kind: 'cancel' } as never)).error;
      if (error?.code === '23505') return fail('এই তারিখে আগে থেকেই একটি পরিবর্তন আছে', 409);
      break;
    }
    case 'delete_exception': {
      const res = await db.from('chamber_session_exceptions').delete().eq('id', input.exceptionId).eq('doctor_id', doctorId).select('*');
      if (!res.error && res.data.length === 0) return fail('পরিবর্তনটি খুঁজে পাওয়া যায়নি', 404);
      before = res.data;
      error = res.error;
      break;
    }
    case 'day_off':
    case 'day_late':
      error = (await db.from('doctor_day_status').upsert(
        { doctor_id: doctorId, on_date: today, kind: input.action === 'day_off' ? 'off' : 'late', late_minutes: input.action === 'day_late' ? input.minutes : null } as never,
        { onConflict: 'doctor_id,on_date' },
      )).error;
      break;
    case 'clear_day':
      error = (await db.from('doctor_day_status').delete().eq('doctor_id', doctorId).eq('on_date', today)).error;
      break;
  }

  if (error) return dbFail(error);
  await writeAudit(db, guard.session.id, 'update', 'doctor', doctorId, { before: { schedule: before }, after: { schedule: input } });
  return NextResponse.json({ ok: true });
}
