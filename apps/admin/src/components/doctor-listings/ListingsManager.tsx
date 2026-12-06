'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { COPY } from './copy';

export type ListingRow = {
  id: string;
  status: string;
  createdAt: string;
  fullName: string;
  registrationNo: string;
  council: string | null;
  specialty: string | null;
  phone: string | null;
  place: string | null;
  note: string | null;
  decisionNote: string | null;
  requesterEmail: string | null;
};

type Action = { row: ListingRow; kind: 'approve' | 'reject' };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

const STATUS_LABEL: Record<string, string> = {
  approved: COPY.statusApproved,
  rejected: COPY.statusRejected,
  withdrawn: COPY.statusWithdrawn,
};

export function ListingsManager({ rows, status, counts }: { rows: ListingRow[]; status: string; counts: Record<string, number> }) {
  const router = useRouter();
  const toast = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [slug, setSlug] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setAction(null);
    setNote('');
    setSlug('');
  };

  const submit = async () => {
    if (!action) return;
    setBusy(true);
    const res = await fetch(`/api/admin/doctor-listings/${action.row.id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ decision: action.kind, doctorSlug: action.kind === 'approve' ? slug : undefined, note }),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      const d = res ? await res.json().catch(() => null) : null;
      toast.push(d?.error ?? COPY.failed, 'error');
      return;
    }
    toast.push(COPY.saved, 'success');
    setAction(null);
    setNote('');
    setSlug('');
    router.refresh();
  };

  const dialog = action
    ? action.kind === 'approve'
      ? { title: COPY.approveTitle, description: COPY.approveBody, label: COPY.approve, variant: 'info' as const }
      : { title: COPY.rejectTitle, description: COPY.rejectBody, label: COPY.reject, variant: 'danger' as const }
    : null;

  const detail = (label: string, value: string | null) =>
    value ? (
      <p className="text-[13px] text-neutral-600">
        <span className="text-neutral-500">{label}:</span> {value}
      </p>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      <nav className="flex flex-wrap items-center gap-2" aria-label="Request status">
        {Object.keys(COPY.tabs).map((key) => (
          <Link
            key={key}
            href={`/doctor-listings?status=${key}`}
            className={`min-h-[44px] rounded-full px-4 py-2.5 text-admin-body ${
              key === status ? 'bg-brand-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {COPY.tabs[key]} ({counts[key] ?? 0})
          </Link>
        ))}
        <Link href="/doctors/new" className="ml-auto min-h-[44px] rounded-full border border-neutral-300 px-4 py-2.5 text-admin-body text-neutral-700 hover:bg-neutral-50">
          {COPY.createProfile}
        </Link>
      </nav>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-6 text-admin-body text-neutral-500">{COPY.empty}</div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-lg border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-admin-body font-medium text-neutral-900">{row.fullName}</p>
                  <p className="text-[13px] text-neutral-500">
                    {COPY.requestedBy}: {row.requesterEmail ?? 'unknown'} · {COPY.when} {formatDate(row.createdAt)}
                  </p>
                </div>
                {row.status !== 'pending' && (
                  <StatusBadge color={row.status === 'approved' ? 'approved' : 'neutral'} label={STATUS_LABEL[row.status] ?? row.status} />
                )}
              </div>
              <div className="mt-2 flex flex-col gap-0.5">
                {detail(COPY.registration, row.registrationNo)}
                {detail(COPY.council, row.council)}
                {detail(COPY.specialty, row.specialty)}
                {detail(COPY.phone, row.phone)}
                {detail(COPY.place, row.place)}
                {row.note && <p className="mt-1 text-[13px] text-neutral-700">{row.note}</p>}
                {row.decisionNote && <p className="mt-1 text-[13px] text-neutral-500">{row.decisionNote}</p>}
              </div>

              {row.status === 'pending' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAction({ row, kind: 'approve' })}
                    className="min-h-[44px] rounded-lg bg-brand-600 px-4 text-admin-body text-white hover:bg-brand-700"
                  >
                    {COPY.approve}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAction({ row, kind: 'reject' })}
                    className="min-h-[44px] rounded-lg border border-neutral-300 px-4 text-admin-body text-neutral-700 hover:bg-neutral-50"
                  >
                    {COPY.reject}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {dialog && (
        <ConfirmDialog
          open
          title={dialog.title}
          description={dialog.description}
          confirmLabel={dialog.label}
          cancelLabel={COPY.cancel}
          variant={dialog.variant}
          busy={busy}
          onConfirm={submit}
          onCancel={close}
        >
          {action?.kind === 'approve' && (
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              maxLength={120}
              placeholder={COPY.slugPlaceholder}
              className="mt-3 w-full rounded-lg border border-neutral-300 p-2 text-admin-body"
            />
          )}
          {action?.kind === 'reject' && (
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={COPY.notePlaceholder}
              className="mt-3 w-full rounded-lg border border-neutral-300 p-2 text-admin-body"
            />
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
