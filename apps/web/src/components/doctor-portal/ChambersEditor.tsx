'use client';

import { formatAddress } from '@/lib/address-format';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Building2, Check, Compass, MapPin, MapPinned, MoreVertical, Pencil, Phone, Plus, Search, Sparkles, Star, Trash2, Wallet } from 'lucide-react';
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
import { rupees } from '@/components/doctor-portal/overview-ui';
import { StickyActionBar, ToggleCard } from '@/components/doctor-portal/form-ui';
import { useLeaveGuard } from '@/components/doctor-portal/useLeaveGuard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChamberPhotoSlots } from './ChamberPhotoSlots';

type Option = { id: string; label: string };
type Editing = { id: string | null; draft: ChamberDraft; initial: ChamberDraft };

const TILE_TONES = [
  'bg-life-50 text-life-700',
  'bg-accent-50 text-amber-700',
  'bg-brand-50 text-brand-600',
  'bg-dp-tint text-dp-primary',
];

const MENU_ITEM =
  'flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-[13.5px] font-semibold text-dp-ink transition hover:bg-dp-wash disabled:opacity-40 focus-visible:outline-none focus-visible:bg-dp-wash';

export function ChambersEditor({ chambers, areas }: { chambers: ChamberEditData[]; areas: Option[] }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // A successful save/delete is only shown as done once the refreshed list has arrived
  // (router.refresh() is asynchronous), so the screen never contradicts what was just saved.
  const [awaiting, setAwaiting] = useState<'saved' | 'deleted' | null>(null);
  const busy = saving || awaiting !== null;
  const [errorKey, setErrorKey] = useState<EditErrorKey | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [areaQuery, setAreaQuery] = useState('');
  const [areaOpen, setAreaOpen] = useState(false);
  const filteredAreas = useMemo(() => {
    const q = areaQuery.trim().toLocaleLowerCase();
    return (q ? areas.filter((a) => a.label.toLocaleLowerCase().includes(q)) : areas).slice(0, 8);
  }, [areaQuery, areas]);

  const dirty = editing !== null && JSON.stringify(editing.draft) !== JSON.stringify(editing.initial);
  const guard = useLeaveGuard({
    open: editing !== null,
    dirty,
    onClose: () => { setEditing(null); setErrorKey(null); setAreaQuery(''); setAreaOpen(false); },
  });

  useEffect(() => {
    if (!awaiting) return;
    // New props arrived: the list now reflects the server state.
    if (editing) guard.close();
    setConfirmId(null);
    setNote(t(awaiting === 'saved' ? 'chambers.saved' : 'chambers.deleted'));
    setAwaiting(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chambers]);

  // Safety net: if the refresh never delivers (offline), stop waiting instead of freezing the form.
  useEffect(() => {
    if (!awaiting) return;
    const timer = setTimeout(() => {
      guard.close();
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
    setEditing({ id, draft, initial: draft });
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
      <div className="flex flex-col gap-4 pb-[calc(12rem+env(safe-area-inset-bottom))]">
        <div className="rounded-dp-md border border-dp-line bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-dp-ink">
              {editing.id ? t('chambers.editHeading') : t('chambers.formHeading')}
            </h2>
            <span className="shrink-0 rounded-full bg-dp-tint px-2.5 py-1 text-[11px] font-bold text-dp-action-dark">
              {editing.id ? t('chambers.edit') : t('chambers.add')}
            </span>
          </div>
          <p className="mt-1.5 text-[13px] leading-5 text-dp-muted">{t('chambers.formIntro')}</p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-dp-muted">
            <Check className="h-3.5 w-3.5 text-dp-primary" aria-hidden />
            {t('chambers.requiredNote')}
          </p>
        </div>

        <form onSubmit={save} className="flex flex-col gap-4">
          <section className="rounded-dp-lg border border-dp-line bg-white p-4 shadow-dp-rest">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-dp-tint text-dp-primary"><MapPin className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-dp-ink">{t('chambers.groupWhere')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-dp-muted">{t('chambers.locationIntro')}</p>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <Field label={t('chambers.name') + ' *'} htmlFor="ch-name">
                <input id="ch-name" required value={d.name} maxLength={120} onChange={(e) => setField('name', e.target.value)} placeholder={t('chambers.namePlaceholder')} className={FIELD + ' rounded-xl border-dp-line'} />
              </Field>
              <div className="relative">
                <Field label={t('chambers.location') + ' *'} htmlFor="ch-location-search">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dp-muted" />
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
                      className={FIELD + ' rounded-xl border-dp-line pl-10'}
                    />
                  </div>
                </Field>
                {areaOpen && (
                  <div id="ch-location-options" role="listbox" className="absolute z-[320] mt-1 max-h-56 w-full overflow-y-auto rounded-dp-md border border-dp-line bg-white p-1.5 shadow-dp-float">
                    {filteredAreas.length ? filteredAreas.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        role="option"
                        aria-selected={d.locationId === a.id}
                        onClick={() => { setField('locationId', a.id); setAreaQuery(a.label); setAreaOpen(false); }}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-[14px] text-dp-ink hover:bg-dp-wash"
                      >
                        {a.label}
                        {d.locationId === a.id && <Check className="h-4 w-4 text-dp-primary" />}
                      </button>
                    )) : <p className="px-3 py-3 text-[13px] text-dp-muted">{t('chambers.noLocationMatch')}</p>}
                  </div>
                )}
                {!areaOpen && d.locationId && <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-700"><Check className="h-3 w-3" />{t('chambers.locationSelected')}</p>}
              </div>
              <Field label={t('chambers.address') + ' *'} htmlFor="ch-address">
                <textarea id="ch-address" required rows={3} maxLength={300} value={d.address} onChange={(e) => setField('address', e.target.value)} placeholder={t('chambers.addressPlaceholder')} className={FIELD + ' h-auto min-h-[88px] rounded-xl border-dp-line py-3'} />
              </Field>
              <div className="rounded-dp-md border border-dp-line bg-dp-wash p-3.5">
                <div className="flex items-center gap-2">
                  <MapPinned className="h-4 w-4 text-dp-primary" />
                  <span className="flex-1 text-[13px] font-semibold text-dp-ink">{t('chambers.pinLocation')}</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-dp-muted">{t('chambers.pinLocationHelp')}</p>
                <Field label={t('chambers.mapLink')} hint={t('chambers.mapLinkHint')} htmlFor="ch-map">
                  <input id="ch-map" inputMode="url" value={d.mapLink} maxLength={500} onChange={(e) => setField('mapLink', e.target.value)} placeholder="https://" className={FIELD + ' mt-1 rounded-xl border-dp-line'} />
                </Field>
              </div>
            </div>
          </section>

          <section className="rounded-dp-lg border border-dp-line bg-white p-4 shadow-dp-rest">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-life-50 text-life-700"><Phone className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-dp-ink">{t('chambers.groupContact')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-dp-muted">{t('chambers.contactIntro')}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <Field label={t('chambers.phone')} htmlFor="ch-phone">
                <input id="ch-phone" inputMode="tel" value={d.phone} maxLength={20} onChange={(e) => setField('phone', e.target.value)} placeholder="+91" className={FIELD + ' rounded-xl border-dp-line'} />
              </Field>
              <Field label={t('chambers.whatsapp')} htmlFor="ch-wa">
                <input id="ch-wa" inputMode="tel" value={d.whatsapp} maxLength={20} onChange={(e) => setField('whatsapp', e.target.value)} placeholder="+91" className={FIELD + ' rounded-xl border-dp-line'} />
              </Field>
              <Field label={t('chambers.fee')} htmlFor="ch-fee">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-dp-muted">₹</span>
                  <input id="ch-fee" inputMode="decimal" value={d.fee} maxLength={9} onChange={(e) => setField('fee', e.target.value)} placeholder="500" className={FIELD + ' rounded-xl border-dp-line pl-9'} />
                </div>
              </Field>
            </div>
          </section>

          <section className="rounded-dp-lg border border-dp-line bg-white p-4 shadow-dp-rest">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-amber-700"><Compass className="h-5 w-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold text-dp-ink">{t('chambers.profileSettings')}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-dp-muted">{t('chambers.profileSettingsIntro')}</p>
              </div>
            </div>
            {chambers.length > 1 && (
              <div className="border-b border-dp-line py-3">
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
              onClick={guard.ask}
              className="h-12 shrink-0 rounded-xl border border-dp-line bg-white px-4 text-[14px] font-semibold text-dp-body shadow-sm disabled:opacity-40"
            >
              {t('chambers.cancel')}
            </button>
            <button type="submit" disabled={busy} className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-dp-action px-5 text-[14px] font-bold text-white shadow-dp-raised transition hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action focus-visible:ring-offset-2 disabled:opacity-40">
              <Check className="h-4 w-4" />
              {busy ? t('chambers.saving') : t('chambers.save')}
            </button>
          </StickyActionBar>
        </form>
        <BottomSheet open={guard.pending !== null} onClose={guard.keep} title={t('chambers.leave.title')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-[14px] leading-6 text-dp-body">{t('chambers.leave.body')}</p>
            <button type="button" onClick={guard.keep} className="h-12 rounded-xl bg-dp-action text-[14px] font-bold text-white">{t('chambers.leave.keep')}</button>
            <button
              type="button"
              onClick={() => {
                const href = guard.pending?.href;
                if (!href) return guard.close();
                guard.forget();
                setEditing(null);
                router.replace(href);
              }}
              className="h-12 rounded-xl border border-dp-line bg-white text-[14px] font-semibold text-rose-600"
            >
              {t('chambers.leave.discard')}
            </button>
          </div>
        </BottomSheet>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">

      {note && <Notice tone="info">{note}</Notice>}
      {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}

      {chambers.length === 0 && (
        <section className="overflow-hidden rounded-dp-lg border border-dp-line bg-white p-5 shadow-dp-rest">
          <div className="mx-auto flex h-[92px] w-[92px] items-center justify-center rounded-dp-xl bg-dp-tint text-dp-primary">
            <Building2 className="h-11 w-11" strokeWidth={1.5} />
          </div>
          <h2 className="mt-5 text-center text-[19px] font-bold tracking-tight text-dp-ink">{t('chambers.emptyTitle')}</h2>
          <p className="mx-auto mt-2 max-w-[300px] text-center text-[13px] leading-6 text-dp-muted">{t('chambers.emptyBody')}</p>
          <button type="button" onClick={() => beginEdit(null, emptyChamberDraft(true))} className="dp-press mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-dp-md bg-dp-action text-[14px] font-bold text-white shadow-dp-raised transition-colors hover:bg-dp-action-dark">
            <Plus className="h-5 w-5" />{t('chambers.addFirst')}
          </button>
          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-dp-muted">
            <Check className="h-3.5 w-3.5 text-emerald-600" />{t('chambers.emptyFootnote')}
          </div>
        </section>
      )}

      {chambers.length > 0 && (
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[17px] font-bold text-dp-ink">{t('chambers.yourLocations')}</h2>
            <p className="mt-0.5 text-[12px] text-dp-muted">{t('chambers.locationsHint')}</p>
          </div>
          <span className="rounded-full bg-dp-tint px-3 py-1.5 text-[11px] font-bold text-dp-action-dark">{chambers.length} / 10</span>
        </div>
      )}

      {chambers.map((c, index) => {
        return (
          <section
            key={c.id}
            className="relative animate-dp-rise rounded-dp-lg border border-dp-line bg-white shadow-dp-rest motion-reduce:animate-none"
            style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
          >
            <div className="relative flex items-start gap-3 p-4">
              <div className={'flex h-14 w-14 shrink-0 items-center justify-center rounded-dp-md ' + TILE_TONES[index % TILE_TONES.length]}>
                <Building2 className="h-7 w-7" strokeWidth={1.5} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="min-w-0 text-[16px] font-bold leading-5 tracking-[-0.01em] text-dp-ink [overflow-wrap:anywhere]">{c.chamber_name}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {c.is_primary && (
                    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-amber-50 px-2.5 text-[12px] font-semibold leading-none text-amber-800">
                      <Star className="h-3 w-3" aria-hidden />{t('chambers.defaultBadge')}
                    </span>
                  )}
                  <span className={'inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold leading-none ' + (c.is_active ? 'bg-life-50 text-life-700' : 'bg-slate-100 text-slate-600')}>
                    {c.is_active ? t('chambers.publicBadge') : t('chambers.hiddenBadge')}
                  </span>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-dp-muted">
                  <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0 text-dp-primary" aria-hidden />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{formatAddress(c.address_line, areaLabel(c.location_id))}</span>
                </p>
              </div>
              {confirmId !== c.id && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setMenuId(menuId === c.id ? null : c.id)}
                    aria-haspopup="menu"
                    aria-expanded={menuId === c.id}
                    aria-label={t('chambers.moreActions')}
                    className={'dp-press flex h-11 w-11 shrink-0 items-center justify-center rounded-dp-sm text-dp-muted transition hover:bg-dp-wash hover:text-dp-action-dark disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action' + (menuId === c.id ? ' bg-dp-tint text-dp-action-dark' : '')}
                  >
                    <MoreVertical className="h-5 w-5" aria-hidden />
                  </button>
                  {menuId === c.id && (
                    <>
                      <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => setMenuId(null)} className="fixed inset-0 z-20 cursor-default bg-transparent" />
                      <div role="menu" aria-label={t('chambers.moreActions')} className="absolute right-3 top-14 z-30 w-56 animate-dp-rise overflow-hidden rounded-dp-md border border-dp-line bg-white py-1.5 shadow-dp-float motion-reduce:animate-none">
                        <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuId(null); beginEdit(c.id, draftFromChamber(c)); }} className={MENU_ITEM}>
                          <Pencil className="h-4 w-4 text-dp-primary" aria-hidden />{t('chambers.editDetails')}
                        </button>
                        {!c.is_primary && c.is_active && (
                          <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuId(null); makeMain(c); }} className={MENU_ITEM}>
                            <Star className="h-4 w-4 text-amber-700" aria-hidden />{t('chambers.makeMain')}
                          </button>
                        )}
                        <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuId(null); setConfirmId(c.id); }} className={MENU_ITEM + ' text-rose-700 hover:bg-rose-50'}>
                          <Trash2 className="h-4 w-4" aria-hidden />{t('chambers.delete')}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            <div className="mx-4 mb-4 grid grid-cols-2 gap-2 rounded-dp-md bg-dp-wash p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-dp-muted"><Wallet className="h-3.5 w-3.5" aria-hidden />{t('chambers.feeLabel')}</div>
                <p className="mt-1 text-[15px] font-bold tabular-nums text-dp-ink">{c.consultation_fee !== null ? rupees(c.consultation_fee) : t('chambers.feeNotSet')}</p>
              </div>
              <div className="min-w-0 border-l border-dp-line pl-3">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-dp-muted"><Phone className="h-3.5 w-3.5" aria-hidden />{t('chambers.phone')}</div>
                <p className="mt-1 truncate text-[15px] font-bold tabular-nums text-dp-ink">{c.phone || '—'}</p>
              </div>
            </div>
            <ChamberPhotoSlots chamberId={c.id} />
            {confirmId === c.id ? (
              <div className="border-t border-rose-100 bg-rose-50/70 p-4">
                <p className="text-[14px] font-bold text-rose-900">{t('chambers.deleteTitle')}</p>
                <p className="mt-1 text-[12px] leading-5 text-rose-800">{t('chambers.deleteImpact')}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => remove(c.id)} className="h-11 flex-1 rounded-xl bg-rose-600 text-[13px] font-bold text-white disabled:opacity-40">{t('chambers.confirmDelete')}</button>
                  <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="h-11 flex-1 rounded-xl border border-rose-200 bg-white text-[13px] font-bold text-rose-800">{t('chambers.cancel')}</button>
                </div>
              </div>
            ) : null}
          </section>
        );
      })}

      {chambers.length > 0 && (
        <button type="button" disabled={busy || chambers.length >= 10} onClick={() => beginEdit(null, emptyChamberDraft(chambers.length === 0))} className="dp-press mt-1 flex min-h-14 items-center justify-center gap-2 rounded-dp-md bg-dp-action px-4 text-[14px] font-bold text-white shadow-dp-raised transition-colors hover:bg-dp-action-dark disabled:opacity-40">
          <Plus className="h-5 w-5" />{t('chambers.add')}
        </button>
      )}
      <div className="rounded-dp-md border border-dp-line bg-dp-wash px-4 py-3">
        <div className="flex items-center gap-2 text-[12px] font-bold text-dp-ink"><Sparkles className="h-4 w-4 text-dp-primary" />{t('chambers.workflowTipTitle')}</div>
        <p className="mt-1 text-[12px] leading-5 text-dp-muted">{t('chambers.workflowTipBody')}</p>
      </div>
    </div>
  );
}



