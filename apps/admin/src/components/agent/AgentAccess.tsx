'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { PRESET_HELP, PRESET_LABEL, type PresetId } from '@/lib/agent-presets';

export type TokenView = {
  id: string; name: string; scopes: string[]; daily_action_cap: number; is_active: boolean;
  expires_at: string | null; revoked_at: string | null; last_used_at: string | null; created_at: string;
  grants: Record<string, 'allow' | 'deny'>;
  limits: Record<string, number>;
};
type Op = { id: string; summary: string; tier: 'standard' | 'high' | 'critical' };
type Mode = 'allow' | 'approve' | 'deny';

const MODE_LABEL: Record<Mode, string> = { allow: 'অটো-অ্যালাউ', approve: 'অনুমোদন লাগবে', deny: 'নিষিদ্ধ' };

function GrantRow({ token, op }: { token: TokenView; op: Op }) {
  const toast = useToast();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(token.grants[op.id] ?? 'approve');
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState<string>(token.limits[op.id] ? String(token.limits[op.id]) : '');

  async function saveLimit() {
    const n = limit.trim() === '' ? null : Number(limit);
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 1000)) { toast.push('সীমা ১–১০০০ এর মধ্যে হতে হবে', 'error'); return; }
    setBusy(true);
    const res = await fetch('/api/admin/agent/grants', {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token_id: token.id, operation: op.id, mode: 'allow', daily_limit: n }),
    });
    setBusy(false);
    if (!res.ok) toast.push('সংরক্ষণ ব্যর্থ', 'error'); else { toast.push('সংরক্ষিত'); router.refresh(); }
  }

  async function change(next: Mode) {
    const prev = mode;
    setMode(next); setBusy(true);
    const res = await fetch('/api/admin/agent/grants', {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token_id: token.id, operation: op.id, mode: next }),
    });
    setBusy(false);
    if (!res.ok) { setMode(prev); toast.push('সংরক্ষণ ব্যর্থ', 'error'); } else { toast.push('সংরক্ষিত'); router.refresh(); }
  }

  return (
    <tr className="border-t border-neutral-100">
      <td className="py-2 pr-3 font-mono text-admin-small">{op.id}</td>
      <td className="py-2 pr-3 text-admin-small text-neutral-500">{op.summary}</td>
      <td className="py-2">
        <select value={mode} disabled={busy} onChange={(e) => change(e.target.value as Mode)}
          className="rounded border border-neutral-300 bg-white px-2 py-1 text-admin-small">
          {(['approve', 'deny', ...(op.tier === 'critical' ? [] : ['allow'])] as Mode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
        </select>
        {mode === 'allow' && (
          <span className="ml-2 inline-flex items-center gap-1 text-admin-small text-neutral-500">
            দিনে
            <input
              type="number" min={1} max={1000} value={limit} disabled={busy} placeholder="∞"
              onChange={(e) => setLimit(e.target.value)} onBlur={saveLimit}
              className="w-16 rounded border border-neutral-300 px-1 py-0.5"
            />
            টি, তারপর অনুমোদন লাগবে
          </span>
        )}
      </td>
    </tr>
  );
}

export function AgentAccess({ tokens, operations }: { tokens: TokenView[]; operations: Op[] }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['read', 'propose']);
  const [raw, setRaw] = useState<string | null>(null);
  const [openToken, setOpenToken] = useState<string | null>(null);

  async function applyPreset(tokenId: string, preset: PresetId) {
    if (!window.confirm(`“${PRESET_LABEL[preset]}” প্রয়োগ করবেন?\n${PRESET_HELP[preset]}\n(এই টোকেনের আগের সব সেটিং মুছে যাবে)`)) return;
    const res = await fetch('/api/admin/agent/grants/preset', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token_id: tokenId, preset }),
    });
    if (!res.ok) toast.push('প্রয়োগ ব্যর্থ', 'error'); else { toast.push('প্রিসেট প্রয়োগ হয়েছে'); router.refresh(); }
  }

  const toggle = (s: string) => setScopes((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  async function create() {
    const res = await fetch('/api/admin/agent/tokens', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, scopes }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.push(json.error ?? 'তৈরি ব্যর্থ', 'error');
    setRaw(json.token); setName(''); router.refresh();
  }

  async function revoke(id: string) {
    if (!window.confirm('এই টোকেন বাতিল করবেন? অপেক্ষমাণ প্রস্তাবও বাতিল হবে।')) return;
    const res = await fetch('/api/admin/agent/tokens', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }),
    });
    if (!res.ok) toast.push('বাতিল ব্যর্থ', 'error'); else { toast.push('বাতিল হয়েছে'); router.refresh(); }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-admin-h2 text-neutral-900">টোকেন ও অ্যাক্সেস</h2>
      <p className="text-admin-body text-neutral-500">
        প্রতিটি অপারেশনের জন্য ঠিক করুন: <b>অটো-অ্যালাউ</b> (টোকেনের মালিকের নামে সঙ্গে সঙ্গে চলে), <b>অনুমোদন লাগবে</b> (ডিফল্ট) বা <b>নিষিদ্ধ</b>.
        ক্রিটিক্যাল অপারেশন কখনো অটো-অ্যালাউ হয় না।
      </p>

      {raw && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <p className="text-admin-body font-medium text-amber-900">নতুন টোকেন (এটি আর দেখানো হবে না — এখনই সংরক্ষণ করুন):</p>
          <code className="mt-2 block break-all rounded bg-white p-2 text-admin-small">{raw}</code>
          <button type="button" className="mt-2 text-admin-small underline" onClick={() => { void navigator.clipboard?.writeText(raw); toast.push('কপি হয়েছে'); }}>কপি করুন</button>
          <button type="button" className="ml-4 text-admin-small underline" onClick={() => setRaw(null)}>বন্ধ করুন</button>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-neutral-200 bg-white p-4">
        <label className="flex flex-col gap-1 text-admin-small">নাম
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="rounded border border-neutral-300 px-3 py-2 text-admin-body" placeholder="যেমন hermes-laptop" />
        </label>
        {['read', 'moderate', 'propose'].map((s) => (
          <label key={s} className="flex items-center gap-1 text-admin-small">
            <input type="checkbox" checked={scopes.includes(s)} onChange={() => toggle(s)} /> {s}
          </label>
        ))}
        <button type="button" disabled={!name.trim() || scopes.length === 0} onClick={create}
          className="rounded bg-brand-600 px-4 py-2 text-admin-body font-medium text-white disabled:opacity-50">নতুন টোকেন</button>
      </div>

      {tokens.map((t) => {
        const dead = !t.is_active || !!t.revoked_at;
        return (
          <div key={t.id} className="rounded-lg border border-neutral-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-neutral-900">{t.name}</span>
              <span className="text-admin-small text-neutral-500">scopes: {t.scopes.join(', ')} · দৈনিক সীমা {t.daily_action_cap}</span>
              <span className="text-admin-small text-neutral-500">শেষ ব্যবহার: {t.last_used_at ? new Date(t.last_used_at).toLocaleString('bn-BD') : '—'}</span>
              {dead ? <span className="text-admin-small text-emergency-700">বাতিল</span> : (
                <>
                  <button type="button" className="ml-auto text-admin-small underline" onClick={() => setOpenToken(openToken === t.id ? null : t.id)}>
                    {openToken === t.id ? 'অ্যাক্সেস লুকান' : 'অ্যাক্সেস ঠিক করুন'}
                  </button>
                  <button type="button" className="text-admin-small text-emergency-700 underline" onClick={() => revoke(t.id)}>বাতিল করুন</button>
                </>
              )}
            </div>
            {openToken === t.id && !dead && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-admin-small">
                <span className="text-neutral-500">প্রিসেট:</span>
                {(Object.keys(PRESET_LABEL) as PresetId[]).map((p) => (
                  <button key={p} type="button" title={PRESET_HELP[p]} onClick={() => applyPreset(t.id, p)}
                    className="rounded border border-neutral-300 bg-white px-2 py-1 hover:bg-neutral-50">{PRESET_LABEL[p]}</button>
                ))}
              </div>
            )}
            {openToken === t.id && !dead && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left">
                  <tbody>
                    {operations.map((op) => <GrantRow key={op.id} token={t} op={op} />)}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
