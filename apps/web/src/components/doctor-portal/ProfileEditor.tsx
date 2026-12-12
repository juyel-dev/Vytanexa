'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Json } from '@vytanexa/database';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { BTN_PRIMARY, FIELD, Field, Notice } from '@/components/auth/ui';
import {
  changesRegistration,
  diffProfile,
  draftFromProfile,
  EDIT_LOCALES,
  editErrorKey,
  validateDraft,
  type DoctorEditData,
  type EditErrorKey,
  type ProfileDraft,
} from '@/lib/doctor-edit';

type Option = { id: string; label: string };

export function ProfileEditor({ profile, specialties }: { profile: DoctorEditData; specialties: Option[] }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<EditErrorKey | null>(null);
  const [saved, setSaved] = useState<'ok' | 'review' | null>(null);
  const [lang, setLang] = useState<(typeof EDIT_LOCALES)[number]>('en');

  const changes = useMemo(() => diffProfile(profile, draft), [profile, draft]);
  const dirty = Object.keys(changes).length > 0;
  const warnsBadge = changesRegistration(changes) && profile.verification_status === 'verified' && !profile.registration_unverified;

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => {
    setSaved(null);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = validateDraft(draft);
    if (invalid) {
      setErrorKey(invalid);
      return;
    }
    setBusy(true);
    setErrorKey(null);
    const { data, error } = await createClient().rpc('doctor_update_profile', { p_changes: changes as unknown as Json });
    setBusy(false);
    if (error) {
      setErrorKey(editErrorKey(error.message));
      return;
    }
    const review = Boolean((data as { needs_review?: boolean } | null)?.needs_review);
    setSaved(review ? 'review' : 'ok');
    router.refresh();
  };

  const sameAsEnglish = lang !== 'en' && draft.names[lang].trim() !== '' && draft.names[lang].trim() === draft.names.en.trim();
  const nameHint = lang === 'en' ? undefined : draft.names[lang].trim() === '' ? t('edit.notTranslated') : sameAsEnglish ? t('edit.sameAsEnglish') : undefined;
  const bioHint = lang === 'en' ? t('edit.bioHint') : draft.bios[lang].trim() === '' ? t('edit.notTranslated') : undefined;

  return (
    <form onSubmit={save} className="mx-auto flex w-full max-w-[480px] flex-col gap-7 px-4 pb-32 pt-4">
      <p className="text-[13px] leading-5 text-neutral-600">{t('edit.reviewNote')}</p>

      <div role="tablist" aria-label={t('edit.languageTabs')} className="grid grid-cols-3 gap-1 rounded-2xl bg-neutral-100 p-1">
        {EDIT_LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={lang === l}
            onClick={() => setLang(l)}
            className={'min-h-11 rounded-xl text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary ' + (lang === l ? 'bg-white text-dp-action-dark shadow-sm' : 'text-neutral-600')}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>

      <Group title={t('edit.sectionBasics')}>
        <Field label={t('edit.nameIn', { language: t(`edit.langs.${lang}`) })} hint={nameHint} htmlFor="name">
          <input id="name" value={draft.names[lang]} maxLength={120} onChange={(e) => set('names', { ...draft.names, [lang]: e.target.value })} className={FIELD} />
        </Field>
        <Field label={t('edit.category')} htmlFor="category">
          <select id="category" value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)} className={FIELD}>
            {!draft.categoryId && <option value="">{t('edit.choose')}</option>}
            {specialties.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </Group>

      <Group title={t('edit.sectionAbout')}>
        <Field label={t('edit.bioIn', { language: t(`edit.langs.${lang}`) })} hint={bioHint} htmlFor="bio">
          <textarea
            id="bio"
            rows={5}
            maxLength={2000}
            value={draft.bios[lang]}
            onChange={(e) => set('bios', { ...draft.bios, [lang]: e.target.value })}
            className={`${FIELD} h-auto py-3`}
          />
        </Field>
      </Group>

      <Group title={t('edit.sectionPractice')}>
        <Field label={t('edit.degree')} hint={t('edit.degreeHint')} htmlFor="degree">
          <input id="degree" value={draft.degree} onChange={(e) => set('degree', e.target.value)} className={FIELD} />
        </Field>
        <Field label={t('edit.experience')} htmlFor="experience">
          <input id="experience" inputMode="numeric" value={draft.experience} maxLength={2} onChange={(e) => set('experience', e.target.value)} className={FIELD} />
        </Field>
        <Field label={t('edit.spoken')} hint={t('edit.listHint')} htmlFor="languages">
          <input id="languages" value={draft.languages} onChange={(e) => set('languages', e.target.value)} className={FIELD} />
        </Field>
        <Field label={t('edit.expertise')} hint={t('edit.listHint')} htmlFor="expertise">
          <input id="expertise" value={draft.expertise} onChange={(e) => set('expertise', e.target.value)} className={FIELD} />
        </Field>
        <Field label={t('edit.conditions')} hint={t('edit.listHint')} htmlFor="conditions">
          <input id="conditions" value={draft.conditions} onChange={(e) => set('conditions', e.target.value)} className={FIELD} />
        </Field>
      </Group>

      <Group title={t('edit.sectionContact')}>
        <Field label={t('edit.whatsapp')} htmlFor="whatsapp">
          <input id="whatsapp" inputMode="tel" value={draft.whatsapp} maxLength={20} onChange={(e) => set('whatsapp', e.target.value)} className={FIELD} />
        </Field>
        <Field label={t('edit.registrationNo')} htmlFor="reg-no">
          <input id="reg-no" value={draft.registrationNo} maxLength={60} onChange={(e) => set('registrationNo', e.target.value)} className={FIELD} autoComplete="off" />
        </Field>
        <Field label={t('edit.council')} htmlFor="reg-council">
          <input id="reg-council" value={draft.registrationCouncil} maxLength={120} onChange={(e) => set('registrationCouncil', e.target.value)} className={FIELD} />
        </Field>
        {warnsBadge && <Notice tone="info">{t('edit.registrationWarning')}</Notice>}
      </Group>

      {errorKey && <Notice>{t(`editErrors.${errorKey}`)}</Notice>}
      {saved && <Notice tone="info">{saved === 'review' ? t('edit.savedReview') : t('edit.saved')}</Notice>}

      <div className="fixed bottom-0 left-1/2 z-navbar flex w-full max-w-[480px] -translate-x-1/2 items-center gap-3 border-t border-neutral-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <p className="min-w-0 flex-1 text-[13px] leading-5 text-neutral-600" aria-live="polite">
          {dirty ? t('edit.unsaved') : t('edit.nothingToSave')}
        </p>
        <button type="submit" disabled={busy || !dirty} className="h-12 shrink-0 rounded-xl bg-dp-action px-6 text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2 disabled:opacity-40">
          {busy ? t('edit.saving') : t('edit.save')}
        </button>
      </div>
    </form>
  );
}

const LANG_NAMES = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी' } as const;

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="border-b border-neutral-200 pb-2 text-[18px] font-semibold tracking-tight text-neutral-950">{title}</h2>
      {children}
    </section>
  );
}
