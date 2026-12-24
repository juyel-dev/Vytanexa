import { DoctorNav } from '@/components/doctor-portal/DoctorNav';
import { BottomNav } from '@/components/layout/BottomNav';
import { createClient } from '@/lib/supabase/server';
import { getIsDoctor } from '@/lib/queries/doctor-portal';

/**
 * Doctor console layout, intentionally outside the patient (main) layout.
 * This keeps the existing /doctor URLs stable while allowing Doctor Mode's
 * default-entry redirect to send users into the console instead of a loop.
 */
export default async function DoctorConsoleLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const isDoctor = await getIsDoctor(supabase);

  return (
    <>
      <div className="pb-[calc(theme(spacing.navbar)+env(safe-area-inset-bottom))]">{children}</div>
      {isDoctor ? <DoctorNav /> : <BottomNav />}
    </>
  );
}
