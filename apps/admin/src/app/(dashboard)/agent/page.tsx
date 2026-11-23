import type { SupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { OPERATIONS } from '@/lib/agent-operations';
import { reviewFor, type ActionRow } from '@/lib/agent-actions';
import { loadReport } from '@/lib/agent-digest';
import { loadAgreement } from '@/lib/moderation-agreement-loader';
import { autopilotReady, READY_MIN_RATE, READY_MIN_SAMPLES } from '@/lib/moderation-agreement';
import { AgentApprovals, type ActionView } from '@/components/agent/AgentApprovals';
import { AgentAccess, type TokenView } from '@/components/agent/AgentAccess';

export const dynamic = 'force-dynamic';

/**
 * Agent control room: approve/decline what MCP agents propose, and (super
 * admin) manage tokens and per-operation access (allow / approve / deny).
 */
export default async function AgentPage() {
  const session = await requireRole('admin');
  const db = createServiceRoleClient() as unknown as SupabaseClient;

  await db.from('agent_actions').update({ status: 'expired' }).eq('status', 'pending').lt('expires_at', new Date().toISOString());

  const [{ data: pending }, { data: history }] = await Promise.all([
    db.from('agent_actions')
      .select('id, token_id, operation, tier, mode, method, path, params, body, snapshot, summary, status, created_at, expires_at, result_status, result, decision_note, agent_tokens(name)')
      .eq('status', 'pending').order('created_at', { ascending: true }).limit(100),
    db.from('agent_actions')
      .select('id, operation, tier, mode, path, params, body, summary, status, created_at, expires_at, result_status, result, decision_note, agent_tokens(name)')
      .neq('status', 'pending').order('created_at', { ascending: false }).limit(30),
  ]);

  // Attach a before/after review (and stale detection) to each pending action.
  const pendingViews: ActionView[] = await Promise.all(
    ((pending ?? []) as unknown as (ActionRow & { agent_tokens: { name: string } | null })[]).map(async (row) => {
      const { snapshot: _snapshot, token_id: _token, ...rest } = row;
      void _snapshot; void _token;
      return { ...(rest as unknown as ActionView), review: await reviewFor(db, row) };
    })
  );

  const week = await loadReport(db, 7).catch(() => null);
  const agreement = await loadAgreement(db, 30).catch(() => []);
  const TYPE_LABEL = { reviews: 'রিভিউ', questions: 'প্রশ্ন', reports: 'ডেটা রিপোর্ট' } as const;

  const isSuper = session.role === 'super_admin';
  let tokens: TokenView[] = [];
  if (isSuper) {
    const [{ data: t }, { data: g }] = await Promise.all([
      db.from('agent_tokens').select('id, name, scopes, daily_action_cap, is_active, expires_at, revoked_at, last_used_at, created_at').order('created_at', { ascending: false }),
      db.from('agent_grants').select('token_id, operation, mode, daily_limit'),
    ]);
    const grants = new Map<string, Record<string, 'allow' | 'deny'>>();
    const limits = new Map<string, Record<string, number>>();
    for (const row of (g ?? []) as { token_id: string; operation: string; mode: 'allow' | 'deny'; daily_limit: number | null }[]) {
      const m = grants.get(row.token_id) ?? {};
      m[row.operation] = row.mode;
      grants.set(row.token_id, m);
      if (row.daily_limit != null) {
        const l = limits.get(row.token_id) ?? {};
        l[row.operation] = row.daily_limit;
        limits.set(row.token_id, l);
      }
    }
    tokens = ((t ?? []) as Omit<TokenView, 'grants' | 'limits'>[]).map((x) => ({ ...x, grants: grants.get(x.id) ?? {}, limits: limits.get(x.id) ?? {} }));
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">এজেন্ট কন্ট্রোল</h1>
        <p className="mt-1 text-admin-body text-neutral-500">
          MCP এজেন্টের প্রস্তাবিত কাজ এখানে আপনার অনুমোদনের অপেক্ষায় থাকে। অনুমোদন দিলে আপনার নিজের রোল নিয়ে কাজটি চলে।
        </p>
      </div>

      {week && (
        <p className="rounded-lg border border-neutral-200 bg-white p-3 text-admin-small text-neutral-600">
          গত ৭ দিন: <b>{week.total}</b> প্রস্তাব (অটো {week.autoAllowed}) · অনুমোদিত {week.approved} · প্রত্যাখ্যাত {week.declined} · ব্যর্থ {week.failed}
          {week.approvalRate !== null && <> · অনুমোদনের হার {Math.round(week.approvalRate * 100)}%</>}
          {week.medianDecisionMinutes !== null && <> · সিদ্ধান্তে median {Math.round(week.medianDecisionMinutes)} মিনিট</>}
        </p>
      )}

      {agreement.some((a) => a.suggested > 0) && (
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <h2 className="text-admin-h2 text-neutral-900">মডারেশন শ্যাডো মোড (গত ৩০ দিন)</h2>
          <p className="mt-1 text-admin-small text-neutral-500">
            এজেন্ট কিছু না বদলে শুধু সুপারিশ করে; আপনার চূড়ান্ত সিদ্ধান্তের সঙ্গে মেলানো হয়। অটোপাইলটের জন্য কমপক্ষে {READY_MIN_SAMPLES}টি সিদ্ধান্তে {Math.round(READY_MIN_RATE * 100)}% মিল আর প্রায় শূন্য “ভুল অনুমোদন” দরকার।
          </p>
          <table className="mt-2 w-full text-left text-admin-small">
            <thead className="text-neutral-500"><tr><th className="py-1">ধরন</th><th>সুপারিশ</th><th>আপনি সিদ্ধান্ত নিয়েছেন</th><th>মিল</th><th>ভুল অনুমোদন</th><th>অপেক্ষায়</th><th></th></tr></thead>
            <tbody>
              {agreement.filter((a) => a.suggested > 0).map((a) => (
                <tr key={a.type} className="border-t border-neutral-100">
                  <td className="py-1">{TYPE_LABEL[a.type]}</td>
                  <td>{a.suggested}</td>
                  <td>{a.decided}</td>
                  <td>{a.rate === null ? '—' : `${Math.round(a.rate * 100)}%`}</td>
                  <td className={a.falseApprove > 0 ? 'text-emergency-700' : ''}>{a.falseApprove}</td>
                  <td>{a.open}</td>
                  <td>{autopilotReady(a) ? '✅ প্রস্তুত' : '⏳ আরও তথ্য দরকার'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AgentApprovals
        pending={pendingViews}
        history={(history ?? []) as unknown as ActionView[]}
        role={session.role}
      />

      {isSuper ? (
        <AgentAccess
          tokens={tokens}
          operations={OPERATIONS.map((o) => ({ id: o.id, summary: o.summary, tier: o.tier }))}
        />
      ) : (
        <p className="text-admin-body text-neutral-500">টোকেন ও অ্যাক্সেস নিয়ন্ত্রণ শুধু সুপার অ্যাডমিনের জন্য।</p>
      )}
    </div>
  );
}
