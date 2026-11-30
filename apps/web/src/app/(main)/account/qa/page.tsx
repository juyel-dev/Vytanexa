import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircleQuestion } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { TopBarSection } from '@/components/layout/TopBar';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyQuestions } from '@/lib/queries/account';
import { formatRelativeTimeBn, getResolvedLocale } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('account');
  return { title: `${t('rows.myQa')} | Vytanexa` };
}

/**
 * My Questions — VYTANEXA-BLUEPRINT.md § S17 "আমার প্রশ্ন ও উত্তর".
 * Uses `questions_own_read` (migration 0014), so this correctly shows
 * a question the user just submitted even before it's approved and
 * visible on the public `/community/qa` list — the moderation status
 * badge here is what tells them why.
 */
export default async function MyQuestionsPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=/account/qa');

  const t = await getT('account');
  const tQa = await getT('qa');
  const questions = await getMyQuestions(supabase);

  return (
    <>
      <TopBarSection title={t('rows.myQa')} backHref="/account" />
      <div className="px-4 py-4">
        {questions.length === 0 ? (
          <EmptyState
            icon={MessageCircleQuestion}
            title={t('myQa.noQuestionsYet')}
            action={
              <Link href="/community/qa" className="inline-flex h-11 items-center rounded-full bg-brand-600 px-5 text-[14px] font-semibold text-white">
                {tQa('askQuestion')}
              </Link>
            }
          />
        ) : (
          questions.map((q) => {
            const statusPath = `status.moderation.${q.status}` as Parameters<typeof t>[0];
            const statusLabel = t.has(statusPath) ? t(statusPath) : q.status;
            return (
              <div
                key={q.id}
                className="mb-2.5 rounded-xl border border-neutral-200 bg-white p-4 shadow-card"
              >
                {q.status === 'approved' ? (
                  <Link
                    href={`/community/qa/${q.id}`}
                    className="text-[15px] font-semibold text-neutral-900"
                  >
                    {q.title}
                  </Link>
                ) : (
                  <p className="text-[15px] font-semibold text-neutral-900">{q.title}</p>
                )}
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-neutral-500">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                      q.status === 'approved' ? 'bg-life-50 text-life-700' : q.status === 'rejected' ? 'bg-emergency-50 text-emergency-700' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {statusLabel}
                  </span>
                  {q.status === 'approved' && (
                    <>
                      <span>💬 {tQa('answersCount', { count: q.answer_count })}</span>
                      <span>⬆ {q.upvote_count}</span>
                    </>
                  )}
                  <span>{formatRelativeTimeBn(q.created_at, getResolvedLocale())}</span>
                </p>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
