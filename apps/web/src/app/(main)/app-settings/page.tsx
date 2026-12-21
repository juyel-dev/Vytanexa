import { redirect } from 'next/navigation';

/** Legacy URL retained for bookmarks; account data controls now live under Privacy & data. */
export default function AppSettingsPage() {
  redirect('/account/privacy');
}
