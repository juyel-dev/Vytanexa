import { redirect } from 'next/navigation';

/**
 * The weekly "Manage sessions" page was replaced by the date-first Planner tab.
 * Old links and bookmarks land there.
 */
export default function ManageSessionsRedirect() {
  redirect('/doctor/chambers?tab=planner');
}
