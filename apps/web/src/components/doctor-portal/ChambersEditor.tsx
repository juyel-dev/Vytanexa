'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Building2, CalendarDays, Camera, Check, Clock3, Compass, MapPin, MapPinned, Phone, Plus, Search, Sparkles, Star, Wallet } from 'lucide-react';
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
import { OverviewHeader, formatSchedule, rupees, useDayLabels } from '@/components/doctor-portal/overview-ui';
import { StickyActionBar, ToggleCard } from '@/components/doctor-portal/form-ui';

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
  const dayLabels = useDayLabels();
  const [areaQuery, setAreaQuery] = useState('');
  const [areaOpen, setAreaOpen] = useState(false);
  const filteredAreas = useMemo(() => {
    const q = areaQuery.trim().toLocaleLowerCase();
    return (q ? areas.filter((a) => a.label.toLocaleLowerCase().includes(q)) : areas).slice(0, 8);
  }, [areaQuery, areas]);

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
  const beginEdit = (id: string | null, draft: ChamberDraft) => {
    setAreaQuery(areaLabel(draft.locationId));
    setAreaOpen(false);
    setNote(null);
    setErrorKey(null);
    setEditing({ id, draft });
  };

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
      p_data: chamberPayload(editing.draft, { initializeSchedule: editing.id === null }) as unknown as Json,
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
      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 pb-[calc(12rem+env(safe-area-inset-bottom))] pt-1 sm:px-5">
        <OverviewHeader />
        <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#153E8A] via-[#1E58B7] to-[#347DE0] p-5 text-white shadow-[0_16px_34px_rgba(30,88,183,0.22)]">
          <div className="flex items-center justify-between gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Building2 className="h-6 w-6" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-white/90">
              {editing.id ? t('chambers.edit') : t('chambers.add')}
            </span>
          </div>
          <h1 className="mt-5 text-[25px] font-bold leading-tight tracking-[-0.03em] text-white">
            {editing.id ? t('chambers.editHeading') : t('chambers.formHeading')}
          </h1>
          <p className="mt-1.5 max-w-[340px] text-[13px] leading-5 text-blue-50/90">{t('chambers.formIntro')}</p>
          <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-white/85">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20"><Check className="h-3 w-3" /></span>
            {t('chambers.requiredNote')}
          </div>
        </div>

        <form onSubmit={save} className="flex flex-col gap-4">
          <section className="rounded-[24px] border border-[#DCE7FA] bg-white p-4 shadow-[0_4px_18px_rgba(31,80,150,0.05)]">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#1D5ED0]"><MapPin className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-[#12294B]">{t('chambers.groupWhere')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-[#6B7C96]">{t('chambers.locationIntro')}</p>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <Field label={t('chambers.name') + ' *'} htmlFor="ch-name">
                <input id="ch-name" required value={d.name} maxLength={120} onChange={(e) => setField('name', e.target.value)} placeholder={t('chambers.namePlaceholder')} className={FIELD + ' rounded-xl border-[#D8E2F1]'} />
              </Field>
              <div className="relative">
                <Field label={t('chambers.location') + ' *'} htmlFor="ch-location-search">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7B8DA8]" />
                    <input
                      id="ch-location-search"
                      role="combobox"
                      aria-expanded={areaOpen}
                      aria-controls="ch-location-options"
                      autoComplete="off"
                      value={areaQuery}
                      onFocus={() => setAreaOpen(true)}
                      onChange={(e) => { setAreaQuery(e.target.value); setField('locationId', ''); setAreaOpen(true); }}
                      placeholder={t('chambers.locationSearch')}
                      className={FIELD + ' rounded-xl border-[#D8E2F1] pl-10'}
                    />
                  </div>
                </Field>
                {areaOpen && (
                  <div id="ch-location-options" role="listbox" className="absolute z-[320] mt-1 max-h-56 w-full overflow-y-auto rounded-2xl border border-[#DCE7FA] bg-white p-1.5 shadow-[0_14px_32px_rgba(18,41,75,0.16)]">
                    {filteredAreas.length ? filteredAreas.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        role="option"
                        aria-selected={d.locationId === a.id}
                        onClick={() => { setField('locationId', a.id); setAreaQuery(a.label); setAreaOpen(false); }}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-[14px] text-[#243B5D] hover:bg-[#F0F5FF]"
                      >
                        {a.label}
                        {d.locationId === a.id && <Check className="h-4 w-4 text-[#1D5ED0]" />}
                      </button>
                    )) : <p className="px-3 py-3 text-[13px] text-[#71819A]">{t('chambers.noLocationMatch')}</p>}
                  </div>
                )}
                {!areaOpen && d.locationId && <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-700"><Check className="h-3 w-3" />{t('chambers.locationSelected')}</p>}
              </div>
              <Field label={t('chambers.address') + ' *'} htmlFor="ch-address">
                <textarea id="ch-address" required rows={3} maxLength={300} value={d.address} onChange={(e) => setField('address', e.target.value)} placeholder={t('chambers.addressPlaceholder')} className={FIELD + ' h-auto min-h-[88px] rounded-xl border-[#D8E2F1] py-3'} />
              </Field>
              <div className="rounded-2xl border border-[#E3EAF5] bg-[#F8FAFE] p-3.5">
                <div className="flex items-center gap-2">
                  <MapPinned className="h-4 w-4 text-[#346CC0]" />
                  <span className="flex-1 text-[13px] font-semibold text-[#263D5D]">{t('chambers.pinLocation')}</span>
                  <ComingSoonPill label={t('chambers.comingSoon')} />
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-[#72819A]">{t('chambers.pinLocationHelp')}</p>
                <Field label={t('chambers.mapLink')} hint={t('chambers.mapLinkHint')} htmlFor="ch-map">
                  <input id="ch-map" inputMode="url" value={d.mapLink} maxLength={500} onChange={(e) => setField('mapLink', e.target.value)} placeholder="https://" className={FIELD + ' mt-1 rounded-xl border-[#D8E2F1]'} />
                </Field>
              </div>
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DCE7FA] bg-white p-4 shadow-[0_4px_18px_rgba(31,80,150,0.05)]">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E9F8F2] text-[#13845B]"><Phone className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-[#12294B]">{t('chambers.groupContact')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-[#6B7C96]">{t('chambers.contactIntro')}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <Field label={t('chambers.phone')} htmlFor="ch-phone">
                <input id="ch-phone" inputMode="tel" value={d.phone} maxLength={20} onChange={(e) => setField('phone', e.target.value)} placeholder="+91" className={FIELD + ' rounded-xl border-[#D8E2F1]'} />
              </Field>
              <Field label={t('chambers.whatsapp')} htmlFor="ch-wa">
                <input id="ch-wa" inputMode="tel" value={d.whatsapp} maxLength={20} onChange={(e) => setField('whatsapp', e.target.value)} placeholder="+91" className={FIELD + ' rounded-xl border-[#D8E2F1]'} />
              </Field>
              <Field label={t('chambers.fee')} htmlFor="ch-fee">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-[#61748F]">₹</span>
                  <input id="ch-fee" inputMode="decimal" value={d.fee} maxLength={9} onChange={(e) => setField('fee', e.target.value)} placeholder="500" className={FIELD + ' rounded-xl border-[#D8E2F1] pl-9'} />
                </div>
              </Field>
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DCE7FA] bg-white p-4 shadow-[0_4px_18px_rgba(31,80,150,0.05)]">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3E7] text-[#C66A1D]"><Camera className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-bold text-[#12294B]">{t('chambers.photosTitle')}</h2>
                <p className="mt-0.5 text-[12px] text-[#6B7C96]">{t('chambers.photosIntro')}</p>
              </div>
              <ComingSoonPill label={t('chambers.comingSoon')} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(['signboard', 'entrance', 'inside'] as const).map((kind, i) => (
                <div key={kind} className="flex aspect-[1.05] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD8EB] bg-gradient-to-br from-[#F7FAFF] to-[#EEF4FD] px-1 text-center">
                  <ImagePlaceholderIcon />
                  <span className="mt-2 text-[11px] font-semibold leading-4 text-[#526985]">{t(`chambers.photoKind.${kind}`)}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DCE7FA] bg-white p-4 shadow-[0_4px_18px_rgba(31,80,150,0.05)]">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F0EDFF] text-[#6953B8]"><Compass className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-[#12294B]">{t('chambers.profileSettings')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-[#6B7C96]">{t('chambers.profileSettingsIntro')}</p>
              </div>
            </div>
            {chambers.length > 1 && (
              <div className="border-b border-[#EDF1F7] py-3">
                <ToggleCard checked={d.isPrimary} disabled={d.isPrimary || !d.isActive} onChange={(v) => setField('isPrimary', v)} title={t('chambers.defaultTitle')} body={t('chambers.defaultBody')} />
              </div>
            )}
            <div className="pt-3">
              <ToggleCard checked={d.isActive} disabled={d.isPrimary && chambers.length > 1} onChange={(v) => { setField('isActive', v); if (!v) setField('isPrimary', false); else if (chambers.length === 1) setField('isPrimary', true); }} title={t('chambers.publicTitle')} body={d.isPrimary && chambers.length > 1 ? t('chambers.defaultMustMoveFirst') : t('chambers.publicBody')} />
            </div>
          </section>

          {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}

          <StickyActionBar aboveNavigation status={busy ? t('chambers.saving') : t('chambers.saveHint')}>
            <button
              type="button"
              disabled={busy}
              onClick={() => { setEditing(null); setErrorKey(null); setAreaQuery(''); setAreaOpen(false); }}
              className="h-12 shrink-0 rounded-xl border border-[#D8E2F1] bg-white px-4 text-[14px] font-semibold text-[#405675] shadow-sm disabled:opacity-40"
            >
              {t('chambers.cancel')}
            </button>
            <button type="submit" disabled={busy} className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#1558C8] px-5 text-[14px] font-bold text-white shadow-[0_5px_14px_rgba(21,88,200,0.24)] transition hover:bg-[#1049A8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1558C8] focus-visible:ring-offset-2 disabled:opacity-40">
              <Check className="h-4 w-4" />
              {busy ? t('chambers.saving') : t('chambers.save')}
            </button>
          </StickyActionBar>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 pb-28 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#153E8A] via-[#1E58B7] to-[#347DE0] p-5 text-white shadow-[0_16px_34px_rgba(30,88,183,0.2)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-100">{t('chambers.eyebrow')}</p>
            <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.04em] text-white">{t('chambers.title')}</h1>
            <p className="mt-1.5 max-w-[260px] text-[13px] leading-5 text-blue-50/90">{t('chambers.intro')}</p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-white/15 ring-1 ring-white/20">
            <Building2 className="h-7 w-7" strokeWidth={1.7} />
          </span>
        </div>
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[21px] font-bold leading-6 tabular-nums">{chambers.length}</p>
            <p className="mt-0.5 text-[11px] font-medium text-blue-100">{t('chambers.savedLocations')}</p>
          </div>
          <div className="h-8 w-px bg-white/20" />
          <div className="min-w-0 flex-1">
            <p className="text-[21px] font-bold leading-6 tabular-nums">{chambers.filter((c) => c.is_active).length}</p>
            <p className="mt-0.5 text-[11px] font-medium text-blue-100">{t('chambers.visibleLocations')}</p>
          </div>
          <Link href="/doctor/schedule" className="flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-bold text-[#194E9E] shadow-sm">
            <CalendarDays className="h-4 w-4" />{t('schedule.card')}
          </Link>
        </div>
      </section>

      {note && <Notice tone="info">{note}</Notice>}
      {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}

      {chambers.length === 0 && (
        <section className="overflow-hidden rounded-[26px] border border-[#DCE7FA] bg-white p-5 shadow-[0_8px_26px_rgba(31,80,150,0.06)]">
          <div className="mx-auto flex h-[92px] w-[92px] items-center justify-center rounded-[30px] bg-gradient-to-br from-[#DCEAFF] via-[#EAF3FF] to-[#EEF8F5] text-[#1D5ED0] shadow-inner">
            <Building2 className="h-11 w-11" strokeWidth={1.5} />
          </div>
          <h2 className="mt-5 text-center text-[19px] font-bold tracking-tight text-[#142B4B]">{t('chambers.emptyTitle')}</h2>
          <p className="mx-auto mt-2 max-w-[300px] text-center text-[13px] leading-6 text-[#667A96]">{t('chambers.emptyBody')}</p>
          <button type="button" onClick={() => beginEdit(null, emptyChamberDraft(true))} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#1558C8] text-[14px] font-bold text-white shadow-[0_7px_16px_rgba(21,88,200,0.22)] transition hover:bg-[#1049A8]">
            <Plus className="h-5 w-5" />{t('chambers.addFirst')}
          </button>
          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[#8291A7]">
            <Check className="h-3.5 w-3.5 text-emerald-600" />{t('chambers.emptyFootnote')}
          </div>
        </section>
      )}

      {chambers.length > 0 && (
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[17px] font-bold text-[#142B4B]">{t('chambers.yourLocations')}</h2>
            <p className="mt-0.5 text-[12px] text-[#7788A1]">{t('chambers.locationsHint')}</p>
          </div>
          <span className="flex flex-wrap items-center justify-end gap-2"><ComingSoonPill label={t('chambers.reorderComingSoon')} /><span className="rounded-full bg-[#EFF5FF] px-3 py-1.5 text-[11px] font-bold text-[#245EB3]">{chambers.length} / 10</span></span>
        </div>
      )}

      {chambers.map((c, index) => {
        const scheduleText = formatSchedule(c.schedule, dayLabels);
        return (
          <section key={c.id} className="overflow-hidden rounded-[24px] border border-[#DCE7FA] bg-white shadow-[0_5px_20px_rgba(31,80,150,0.055)]">
            <div className="relative flex items-start gap-3 p-4">
              <div className={'flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[20px] ' + (index % 3 === 0 ? 'bg-gradient-to-br from-[#D8E9FF] to-[#EAF2FF] text-[#1E5DBD]' : index % 3 === 1 ? 'bg-gradient-to-br from-[#D9F5E9] to-[#EFFAF4] text-[#15815A]' : 'bg-gradient-to-br from-[#FCE8D6] to-[#FFF4E9] text-[#BB6B25]')}>
                <Building2 className="h-8 w-8" strokeWidth={1.5} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-[16px] font-bold leading-5 text-[#142B4B]">{c.chamber_name}</h2>
                  {c.is_primary && <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4D9] px-2 py-1 text-[10px] font-bold text-[#95610A]"><Star className="h-3 w-3" />{t('chambers.defaultBadge')}</span>}
                </div>
                <span className={'mt-1.5 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ' + (c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>
                  {c.is_active ? t('chambers.publicBadge') : t('chambers.hiddenBadge')}
                </span>
                <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-5 text-[#647894]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B70BF]" />
                  <span>{c.address_line}{areaLabel(c.location_id) ? ', ' + areaLabel(c.location_id) : ''}</span>
                </p>
              </div>
            </div>
            <div className="mx-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F7F9FD] p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#8998AD]"><Wallet className="h-3.5 w-3.5" />{t('chambers.feeLabel')}</div>
                <p className="mt-1 text-[14px] font-bold text-[#263D5D]">{c.consultation_fee !== null ? rupees(c.consultation_fee) : t('chambers.feeNotSet')}</p>
              </div>
              <div className="min-w-0 border-l border-[#E3EAF4] pl-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#8998AD]"><Clock3 className="h-3.5 w-3.5" />{t('chambers.hoursLabel')}</div>
                <p className="mt-1 line-clamp-2 text-[12px] font-semibold leading-4 text-[#263D5D]">{scheduleText || t('chambers.hoursNotSet')}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">
              {c.phone && <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#647894]"><Phone className="h-3.5 w-3.5" />{c.phone}</span>}
              <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-[#7F8FA6]"><Camera className="h-3.5 w-3.5" />{t('chambers.photosNotAdded')} <ComingSoonPill label={t('chambers.comingSoon')} /></span>
            </div>
            {confirmId === c.id ? (
              <div className="border-t border-rose-100 bg-rose-50/70 p-4">
                <p className="text-[14px] font-bold text-rose-900">{t('chambers.deleteTitle')}</p>
                <p className="mt-1 text-[12px] leading-5 text-rose-800">{t('chambers.deleteImpact')}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => remove(c.id)} className="h-11 flex-1 rounded-xl bg-rose-600 text-[13px] font-bold text-white disabled:opacity-40">{t('chambers.confirmDelete')}</button>
                  <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="h-11 flex-1 rounded-xl border border-rose-200 bg-white text-[13px] font-bold text-rose-800">{t('chambers.cancel')}</button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 border-t border-[#EDF1F7] bg-[#FCFDFF] px-4 py-3">
                  <button type="button" disabled={busy} onClick={() => beginEdit(c.id, draftFromChamber(c))} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1558C8] text-[12px] font-bold text-white transition hover:bg-[#1049A8] disabled:opacity-40">
                    <Compass className="h-4 w-4" />{t('chambers.editDetails')}
                  </button>
                  <Link href="/doctor/schedule" className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD9EE] bg-white text-[12px] font-bold text-[#315A91]">
                    <CalendarDays className="h-4 w-4" />{t('chambers.manageHours')}
                  </Link>
                  <button type="button" disabled={busy} onClick={() => setConfirmId(c.id)} aria-label={t('chambers.delete')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-40">
                    <span className="text-[18px] leading-none">×</span>
                  </button>
                </div>
                {!c.is_primary && c.is_active && (
                  <button type="button" disabled={busy} onClick={() => makeMain(c)} className="flex min-h-10 w-full items-center justify-center gap-1.5 border-t border-[#F1E7CA] bg-[#FFFBF1] text-[11px] font-bold text-[#91671B] disabled:opacity-40">
                    <Star className="h-3.5 w-3.5" />{t('chambers.makeMain')}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}

      {chambers.length > 0 && (
        <button type="button" disabled={busy || chambers.length >= 10} onClick={() => beginEdit(null, emptyChamberDraft(chambers.length === 0))} className="mt-1 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#1558C8] px-4 text-[14px] font-bold text-white shadow-[0_7px_18px_rgba(21,88,200,0.2)] transition hover:bg-[#1049A8] disabled:opacity-40">
          <Plus className="h-5 w-5" />{t('chambers.add')}
        </button>
      )}
      <div className="rounded-2xl border border-[#E2EAF5] bg-[#F7FAFF] px-4 py-3">
        <div className="flex items-center gap-2 text-[12px] font-bold text-[#34577F]"><Sparkles className="h-4 w-4 text-[#4D80C6]" />{t('chambers.workflowTipTitle')}</div>
        <p className="mt-1 text-[12px] leading-5 text-[#7587A0]">{t('chambers.workflowTipBody')}</p>
      </div>
    </main>
  );
}

function ComingSoonPill({ label }: { label: string }) {
  return <span className="inline-flex shrink-0 items-center rounded-full border border-[#E5D9B4] bg-[#FFF8E5] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.06em] text-[#98702A]">{label}</span>;
}

function ImagePlaceholderIcon() {
  return <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#7890B2] shadow-sm"><Camera className="h-4 w-4" aria-hidden /></span>;
}

