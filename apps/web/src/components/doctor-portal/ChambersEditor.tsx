'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CalendarDays, Clock, MapPin, Plus, Star, Wallet } from 'lucide-react';
import type { Json } from '@vytanexa/database';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { FIELD, Field, Notice } from '@/components/auth/ui';
import {
  chamberPayload,
  draftFromChamber,
  editErrorKey,
  emptyChamberDraft,
  validateChamber,
  type ChamberDraft,
  type ChamberEditData,
  type EditErrorKey,
} from '@/lib/doctor-edit';
import { formatClock, scheduleRows } from '@/lib/doctor-chamber-schedule';
import { CARD, OverviewHeader, rupees } from '@/components/doctor-portal/overview-ui';
import { FormGroup, StickyActionBar, ToggleCard } from '@/components/doctor-portal/form-ui';
import { ScheduleEditor, useDaysLabel } from '@/components/doctor-portal/ScheduleEditor';

type Option = { id: string; label: string };
type Editing = { id: string | null; draft: ChamberDraft };

export function ChambersEditor({ chambers, areas }: { chambers: ChamberEditData[]; areas: Option[] }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // A successful save/delete is only shown as done once the refreshed list has arrived
  // (router.refresh() is asynchronous), so the screen never contradicts what was just saved.
  const [awaiting, setAwaiting] = useState<'saved' | 'deleted' | null>(null);
  const busy = saving || awaiting !== null;
  const [errorKey, setErrorKey] = useState<EditErrorKey | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!awaiting) return;
    // New props arrived: the list now reflects the server state.
    setEditing(null);
    setConfirmId(null);
    setNote(t(awaiting === 'saved' ? 'chambers.saved' : 'chambers.deleted'));
    setAwaiting(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chambers]);

  // Safety net: if the refresh never delivers (offline), stop waiting instead of freezing the form.
  useEffect(() => {
    if (!awaiting) return;
    const timer = setTimeout(() => {
      setEditing(null);
      setConfirmId(null);
      setAwaiting(null);
      setErrorKey('generic');
    }, 8000);
    return () => clearTimeout(timer);
  }, [awaiting]);

  const areaLabel = (id: string) => areas.find((a) => a.id === id)?.label ?? '';

  const setField = <K extends keyof ChamberDraft>(key: K, value: ChamberDraft[K]) =>
    setEditing((e) => (e ? { ...e, draft: { ...e.draft, [key]: value } } : e));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const invalid = validateChamber(editing.draft);
    if (invalid) {
      setErrorKey(invalid);
      return;
    }
    setSaving(true);
    setErrorKey(null);
    const { error } = await createClient().rpc('doctor_save_chamber', {
      p_chamber_id: editing.id,
      p_data: chamberPayload(editing.draft) as unknown as Json,
    });
    setSaving(false);
    if (error) {
      setErrorKey(editErrorKey(error.message));
      return;
    }
    setAwaiting('saved');
    router.refresh();
  };

  // Re-saves the chamber through the same RPC as the editor; the database moves the Main flag.
  const makeMain = async (c: ChamberEditData) => {
    setSaving(true);
    setErrorKey(null);
    setNote(null);
    const { error } = await createClient().rpc('doctor_save_chamber', {
      p_chamber_id: c.id,
      p_data: chamberPayload({ ...draftFromChamber(c), isPrimary: true }) as unknown as Json,
    });
    setSaving(false);
    if (error) {
      setErrorKey(editErrorKey(error.message));
      return;
    }
    setAwaiting('saved');
    router.refresh();
  };

  const daysLabel = useDaysLabel();

  const remove = async (id: string) => {
    setSaving(true);
    setErrorKey(null);
    const { error } = await createClient().rpc('doctor_delete_chamber', { p_chamber_id: id });
    setSaving(false);
    if (error) {
      setConfirmId(null);
      setErrorKey(editErrorKey(error.message));
      return;
    }
    setAwaiting('deleted');
    router.refresh();
  };

  if (editing) {
    const d = editing.draft;
    return (
      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-32 pt-1 sm:px-5">
        <OverviewHeader />
        <form onSubmit={save} className="flex flex-col gap-7">
          <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{editing.id ? t('chambers.edit') : t('chambers.add')}</h1>

          <FormGroup title={t('chambers.groupWhere')} note={t('chambers.requiredNote')}>
            <Field label={t('chambers.name')} htmlFor="ch-name">
              <input id="ch-name" value={d.name} maxLength={120} onChange={(e) => setField('name', e.target.value)} className={FIELD} />
            </Field>
            <Field label={t('chambers.location')} htmlFor="ch-location">
              <select id="ch-location" value={d.locationId} onChange={(e) => setField('locationId', e.target.value)} className={FIELD}>
                <option value="">{t('edit.choose')}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('chambers.address')} htmlFor="ch-address">
              <textarea id="ch-address" rows={2} maxLength={300} value={d.address} onChange={(e) => setField('address', e.target.value)} className={`${FIELD} h-auto py-3`} />
            </Field>
            <Field label={t('chambers.mapLink')} hint={t('chambers.mapLinkHint')} htmlFor="ch-map">
              <input id="ch-map" inputMode="url" value={d.mapLink} maxLength={500} onChange={(e) => setField('mapLink', e.target.value)} className={FIELD} />
            </Field>
          </FormGroup>

          <FormGroup title={t('chambers.groupContact')}>
            <Field label={t('chambers.phone')} htmlFor="ch-phone">
              <input id="ch-phone" inputMode="tel" value={d.phone} maxLength={20} onChange={(e) => setField('phone', e.target.value)} className={FIELD} />
            </Field>
            <Field label={t('chambers.whatsapp')} htmlFor="ch-wa">
              <input id="ch-wa" inputMode="tel" value={d.whatsapp} maxLength={20} onChange={(e) => setField('whatsapp', e.target.value)} className={FIELD} />
            </Field>
            <Field label={t('chambers.fee')} htmlFor="ch-fee">
              <input id="ch-fee" inputMode="decimal" value={d.fee} maxLength={9} onChange={(e) => setField('fee', e.target.value)} className={FIELD} />
            </Field>
          </FormGroup>

          <FormGroup title={t('chambers.timing')} note={t('chambers.timingNote')}>
            <ScheduleEditor slots={d.slots} onChange={(next) => setField('slots', next)} />
          </FormGroup>

          <FormGroup title={t('chambers.groupVisibility')}>
            <ToggleCard checked={d.isPrimary} onChange={(v) => setField('isPrimary', v)} title={t('chambers.mainTitle')} body={t('chambers.mainBody')} />
            <ToggleCard checked={d.isActive} onChange={(v) => setField('isActive', v)} title={t('chambers.activeTitle')} body={t('chambers.activeBody')} />
          </FormGroup>

          {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}

          <StickyActionBar status={busy ? t('chambers.saving') : ''}>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                setErrorKey(null);
              }}
              className="h-12 shrink-0 rounded-xl border border-neutral-300 bg-white px-4 text-[15px] font-semibold text-neutral-800 disabled:opacity-40"
            >
              {t('chambers.cancel')}
            </button>
            <button type="submit" disabled={busy} className="h-12 shrink-0 rounded-xl bg-dp-action px-6 text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2 disabled:opacity-40">
              {busy ? t('chambers.saving') : t('chambers.save')}
            </button>
          </StickyActionBar>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="space-y-1">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('chambers.title')}</h1>
        <p className="text-[14px] leading-5 text-neutral-600">{t('chambers.intro')}</p>
        <Link
          href="/doctor/schedule"
          className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
        >
          <CalendarDays className="h-4 w-4" aria-hidden /> {t('schedule.card')}
        </Link>
      </section>

      {note && <Notice tone="info">{note}</Notice>}
      {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}
      {chambers.length === 0 && (
        <div className={`${CARD} p-5 text-center`}>
          <p className="text-[15px] font-semibold text-neutral-900">{t('chambers.emptyTitle')}</p>
          <p className="mt-1 text-[14px] leading-6 text-neutral-600">{t('chambers.empty')}</p>
        </div>
      )}

      {chambers.map((c) => {
        const rows = scheduleRows(c.schedule);
        return (
          <section key={c.id} className={`${CARD} p-4 ${c.is_active ? '' : 'opacity-90'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-semibold leading-6 text-neutral-950">{c.chamber_name}</h2>
              {c.is_primary && (
                <span className="inline-flex items-center gap-1 rounded-full bg-dp-wash px-2.5 py-0.5 text-[12px] font-semibold text-dp-action-dark">
                  <Star className="h-3 w-3" aria-hidden />
                  {t('chambers.mainTag')}
                </span>
              )}
              {!c.is_active && <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[12px] font-semibold text-neutral-700">{t('chambers.hiddenTag')}</span>}
            </div>

            <p className="mt-2 flex items-start gap-2 text-[14px] leading-5 text-neutral-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
              <span>
                {c.address_line}
                {areaLabel(c.location_id) ? `, ${areaLabel(c.location_id)}` : ''}
              </span>
            </p>
            {c.consultation_fee !== null && (
              <p className="mt-1.5 flex items-center gap-2 text-[14px] leading-5 text-neutral-700">
                <Wallet className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
                {t('chambers.fee_short', { fee: rupees(c.consultation_fee).replace('\u20b9', '').trim() })}
              </p>
            )}

            <div className="mt-3 rounded-xl bg-dp-wash/60 px-3 py-2.5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-neutral-800">
                <Clock className="h-4 w-4 text-neutral-500" aria-hidden />
                {t('chambers.timing')}
              </p>
              {rows.length === 0 ? (
                <p className="mt-1 text-[14px] text-neutral-600">{t('chambers.noTiming')}</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {rows.map((row) => (
                    <li key={row.days.join('-') + (row.open ?? 'closed')} className="flex items-baseline justify-between gap-3 text-[14px] leading-5">
                      <span className="text-neutral-700">{daysLabel(row.days)}</span>
                      <span className={row.open ? 'shrink-0 font-semibold text-neutral-900' : 'shrink-0 text-neutral-500'}>
                        {row.open && row.close ? t('chambers.timeRange', { open: formatClock(row.open), close: formatClock(row.close) }) : t('chambers.closed')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {confirmId === c.id ? (
              <div className="mt-3 rounded-xl bg-neutral-50 p-3">
                <p className="text-[14px] font-semibold text-neutral-900">{t('chambers.deleteTitle')}</p>
                <p className="mt-1 text-[13px] text-neutral-600">{t('chambers.deleteBody')}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => remove(c.id)} className="h-11 flex-1 rounded-xl bg-emergency-600 text-[14px] font-semibold text-white disabled:opacity-40">
                    {t('chambers.confirmDelete')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="h-11 flex-1 rounded-xl border border-neutral-300 bg-white text-[14px] font-semibold text-neutral-800">
                    {t('chambers.cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setNote(null);
                    setErrorKey(null);
                    setEditing({ id: c.id, draft: draftFromChamber(c) });
                  }}
                  className="h-11 min-w-[88px] flex-1 rounded-xl border border-dp-action bg-white text-[14px] font-semibold text-dp-action-dark hover:bg-dp-wash disabled:opacity-40"
                >
                  {t('chambers.edit')}
                </button>
                {!c.is_primary && c.is_active && (
                  <button type="button" disabled={busy} onClick={() => makeMain(c)} className="h-11 min-w-[88px] flex-1 rounded-xl border border-neutral-300 bg-white text-[14px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40">
                    {t('chambers.makeMain')}
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => setConfirmId(c.id)} className="h-11 min-w-[88px] flex-1 rounded-xl border border-neutral-300 bg-white text-[14px] font-semibold text-emergency-600 hover:bg-neutral-50 disabled:opacity-40">
                  {t('chambers.delete')}
                </button>
              </div>
            )}
          </section>
        );
      })}

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setNote(null);
          setErrorKey(null);
          setEditing({ id: null, draft: emptyChamberDraft(chambers.length === 0) });
        }}
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-dp-action/50 bg-white text-[15px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:opacity-40"
      >
        <Plus className="h-5 w-5" aria-hidden />
        {t('chambers.add')}
      </button>
    </main>
  );
}
