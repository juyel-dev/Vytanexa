import { requireAdmin } from '@/lib/supabase/auth-verify';
import { ShellPrototype } from './ShellPrototype';

export const metadata = {
  title: 'Admin shell concept preview | Vytanexa',
};

export default async function AdminShellConceptPreview() {
  const session = await requireAdmin();

  return <ShellPrototype adminName={session.name} role={session.role} />;
}
