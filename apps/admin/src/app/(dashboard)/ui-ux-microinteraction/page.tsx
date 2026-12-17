import { redirect } from 'next/navigation';

// Backwards-compatible review URL. The redesigned shell is now mounted by
// the authenticated dashboard layout, so this route returns to the workspace.
export default function AdminShellReviewRedirect() {
  redirect('/');
}
