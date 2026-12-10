import Link from 'next/link';
import { ArrowRight, Stethoscope } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { getT } from '@vytanexa/i18n/server';

/**
 * Home shortcut for doctors: the switch from the patient app to the doctor dashboard.
 * Renders nothing for guests and for everyone who does not manage a doctor profile.
 */
export async function DoctorModeCard() {
  const supabase = createClient();
  // getSession reads the cookie only, so guests cost no network call.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;
  if (!(await getIsDoctor(supabase))) return null;

  const t = await getT('doctorPortal');
  return (
    <section className="px-4 pt-3">
      <Link
        href="/doctor"
        className="flex min-h-[64px] items-center gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-600">
          <Stethoscope className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-neutral-900">{t('mode.cardTitle')}</span>
          <span className="block text-[13px] text-neutral-600">{t('mode.cardBody')}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-700">
          {t('mode.open')}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </Link>
    </section>
  );
}
