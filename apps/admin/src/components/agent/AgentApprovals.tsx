'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

export type ActionView = {
  id: string;
  operation: string;
  tier: 'standard' | 'high' | 'critical';
  mode: 'approve' | 'allow';
  path: string;
  params: { id?: string };
  body: unknown;
  summary: string | null;
  status: string;
  created_at: string;
  expires_at: string;
  result_status: number | null;
  result: unknown;
  decision_note: string | null;
  agent_tokens: { name: string } | null;
};

const TIER_LABEL = { standard: 'সাধারণ', high: 'উচ্চ ঝুঁকি', critical: 'ক্রিটিক্যাল' } as const;
const TIER_STYLE = {
  standard: 'bg-neutral-100 text-neutral-700',
  high: 'bg-amber-100 text-amber-800',
  critical: 'bg-emergency-100 text-emergency-700',
} as const;
const STATUS_LABEL: Record<string, string> = {
  executed: '✅ সম্পন্ন', failed: '❌ ব্যর্থ', declined: '🚫 প্রত্যাখ্যাত',
  expired: '⌛ মেয়াদ শেষ', cancelled: '↩️ বাতিল', executing: '⏳ চলছে', pending: '🕒 অপেক্ষায়',
};

function when(iso: string) {
  return new Date(iso).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });
}

function Card({ a, role, onDecide, busy }: { a: ActionView; role: string; onDecide?: (id: string, d: 'approve' | 'decline', note: string) => void; busy?: boolean }) {
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(a.tier !== 'standard');
  const needsSuper = a.tier === 'critical' && role !== 'super_admin';
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-admin-body font-semibold text-neutral-900">{a.operation}</span>
        <span className={`rounded px-2 py-0.5 text-admin-small ${TIER_STYLE[a.tier]}`}>{TIER_LABEL[a.tier]}</span>
        <span className="text-admin-small text-neutral-500">এজেন্ট: {a.agent_tokens?.name ?? '—'} · {when(a.created_at)}</span>
        {a.status !== 'pending' && <span className="ml-auto text-admin-small">{STATUS_LABEL[a.status] ?? a.status}</span>}
      </div>
      {a.summary && <p className="mt-2 text-admin-body text-neutral-800">“{a.summary}”</p>}
      <p className="mt-1 break-all font-mono text-admin-small text-neutral-500">{a.path}</p>

      <button type="button" className="mt-2 text-admin-small text-brand-700 underline" onClick={() => setOpen((v) => !v)}>
        {open ? 'বিস্তারিত লুকান' : 'বিস্তারিত (JSON) দেখুন'}
      </button>
      {open && (
        <pre className="mt-2 max-h-72 overflow-auto rounded bg-neutral-50 p-3 text-admin-small text-neutral-800">
          {JSON.stringify(a.body ?? {}, null, 2)}
        </pre>
      )}

      {a.status === 'pending' && onDecide ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="মন্তব্য (ঐচ্ছিক)"
            className="min-w-[12rem] flex-1 rounded border border-neutral-300 px-3 py-2 text-admin-body"
          />
          <button type="button" disabled={busy || needsSuper} onClick={() => onDecide(a.id, 'approve', note)}
            className="rounded bg-life-600 px-4 py-2 text-admin-body font-medium text-white disabled:opacity-50">
            ✅ অনুমোদন
          </button>
          <button type="button" disabled={busy} onClick={() => onDecide(a.id, 'decline', note)}
            className="rounded border border-neutral-300 bg-white px-4 py-2 text-admin-body text-neutral-800 disabled:opacity-50">
            🚫 প্রত্যাখ্যান
          </button>
          {needsSuper && <span className="text-admin-small text-emergency-700">শুধু সুপার অ্যাডমিন অনুমোদন দিতে পারে</span>}
        </div>
      ) : (
        <div className="mt-2 text-admin-small text-neutral-500">
          {a.result_status != null && <>HTTP {a.result_status}</>}
          {a.decision_note && <> · মন্তব্য: {a.decision_note}</>}
          {a.status === 'failed' && a.result != null && (
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-emergency-50 p-2 text-emergency-700">{JSON.stringify(a.result, null, 2)}</pre>
          )}
        </div>
      )}
    </div>
  );
}

export function AgentApprovals({ pending, history, role }: { pending: ActionView[]; history: ActionView[]; role: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function decide(id: string, decision: 'approve' | 'decline', note: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/agent/actions/${id}/decide`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision, note: note || undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) toast.push(`ব্যর্থ: ${json.error ?? res.status}`, 'error');
      else if (decision === 'approve' && json.status === 'failed') toast.push(`অনুমোদিত, কিন্তু কাজটি ব্যর্থ (HTTP ${json.result_status})`, 'error');
      else toast.push(decision === 'approve' ? 'অনুমোদিত ও সম্পন্ন' : 'প্রত্যাখ্যান করা হয়েছে');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-admin-h2 text-neutral-900">অনুমোদনের অপেক্ষায় ({pending.length})</h2>
      {pending.length === 0 && <p className="text-admin-body text-neutral-500">এই মুহূর্তে কিছু অপেক্ষায় নেই।</p>}
      {pending.map((a) => <Card key={a.id} a={a} role={role} onDecide={decide} busy={busyId === a.id} />)}

      <h2 className="mt-4 text-admin-h2 text-neutral-900">সাম্প্রতিক ইতিহাস</h2>
      {history.length === 0 && <p className="text-admin-body text-neutral-500">এখনো কিছু নেই।</p>}
      {history.map((a) => <Card key={a.id} a={a} role={role} />)}
    </section>
  );
}
