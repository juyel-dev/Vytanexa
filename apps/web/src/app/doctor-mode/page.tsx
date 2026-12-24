import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/current-user';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Doctor Mode | Vytanexa',
  robots: { index: false, follow: false },
};

/**
 * Stable entry URL for Doctor Mode. The actual console keeps the established
 * /doctor URLs so existing links remain valid.
 */
export default async function DoctorModeEntryPage() {
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor-mode');
  if (!(await getIsDoctor(supabase))) redirect('/doctor');
  redirect('/doctor');
}
