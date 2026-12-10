import { DoctorNav } from '@/components/doctor-portal/DoctorNav';
import { BottomNav } from '@/components/layout/BottomNav';
import { createClient } from '@/lib/supabase/server';
import { getIsDoctor } from '@/lib/queries/doctor-portal';

/**
 * The doctor console (/doctor, /doctor/chambers, /doctor/profile). Owners get the doctor
 * navigation; anyone else who lands here (not a doctor yet, claim pending) keeps the patient
 * navigation so they are never stranded without a way back. MainChrome skips its own bar for
 * these paths (see lib/doctor-mode.ts), so exactly one bar is rendered.
 */
export default async function DoctorConsoleLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const isDoctor = await getIsDoctor(supabase);
  return (
    <>
      <div className="pb-[calc(theme(spacing.navbar)+env(safe-area-inset-bottom))]">{children}</div>
      {isDoctor ? <DoctorNav /> : <BottomNav />}
    </>
  );
}
