import { redirect } from 'next/navigation';

/**
 * The daily schedule now lives inside Doctor Mode → Chamber as the
 * default "Schedule" sub-tab (/doctor/chambers). Keep the old URL working
 * for existing links (dashboard, session manager back button, bookmarks).
 */
export default function DoctorSchedulePage() {
  redirect('/doctor/chambers');
}
