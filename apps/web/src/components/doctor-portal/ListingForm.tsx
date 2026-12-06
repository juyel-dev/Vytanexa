'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { BTN_PRIMARY, FIELD, Field, Notice } from '@/components/auth/ui';
import { type PortalErrorKey, DOCTOR_TERMS_VERSION, portalErrorKey, REGISTRATION_MIN } from '@/lib/doctor-portal';

/** "My name is not listed": a doctor asks to be added; an admin creates the profile and links it. */
export function ListingForm() {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [v, setV] = useState({ name: '', registration: '', council: '', specialty: '', phone: '', place: '', note: '' });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<PortalErrorKey | null>(null);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.name.trim().length < 2) {
      setErrorKey('nameRequired');
      return;
    }
    if (v.registration.trim().length < REGISTRATION_MIN) {
      setErrorKey('registrationRequired');
      return;
    }
    setBusy(true);
    setErrorKey(null);
    const { error } = await createClient().rpc('request_doctor_listing', {
      p_full_name: v.name.trim(),
      p_registration_no: v.registration.trim(),
      p_registration_council: v.council.trim(),
      p_specialty: v.specialty.trim(),
      p_phone: v.phone.trim(),
      p_place: v.place.trim(),
      p_note: v.note.trim(),
      p_consent_version: DOCTOR_TERMS_VERSION,
    });
    setBusy(false);
    if (error) {
      setErrorKey(portalErrorKey(error.message));
      return;
    }
    router.replace('/doctor');
    router.refresh();
  };

  const legal = (chunks: React.ReactNode, href: string) => (
    <Link href={href} className="underline underline-offset-2">
      {chunks}
    </Link>
  );

  const input = (id: string, label: string, k: keyof typeof v, max: number, hint?: string, type = 'text') => (
    <Field label={label} hint={hint} htmlFor={id}>
      <input id={id} type={type} value={v[k]} onChange={set(k)} maxLength={max} className={FIELD} autoComplete="off" />
    </Field>
  );

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 py-8">
      <div>
        <h1 className="text-[20px] font-bold text-neutral-900">{t('listing.title')}</h1>
        <p className="mt-2 text-[14px] leading-6 text-neutral-600">{t('listing.intro')}</p>
      </div>
      {input('ls-name', t('listing.fullName'), 'name', 120)}
      {input('ls-reg', t('listing.registration'), 'registration', 60, t('listing.registrationHint'))}
      {input('ls-council', t('listing.council'), 'council', 120)}
      {input('ls-spec', t('listing.specialty'), 'specialty', 120)}
      {input('ls-phone', t('listing.phone'), 'phone', 20, undefined, 'tel')}
      {input('ls-place', t('listing.place'), 'place', 160)}
      <Field label={t('listing.note')} htmlFor="ls-note">
        <textarea id="ls-note" value={v.note} onChange={set('note')} maxLength={1000} rows={3} className={`${FIELD} h-auto py-3`} />
      </Field>
      <label className="flex items-start gap-3 text-[13px] leading-5 text-neutral-700">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
        <span>
          {t.rich('listing.consent', {
            terms: (c) => legal(c, '/page/terms'),
            privacy: (c) => legal(c, '/page/privacy'),
          })}
        </span>
      </label>
      {errorKey && <Notice>{t(`errors.${errorKey}`)}</Notice>}
      <button type="submit" disabled={!agreed || busy} className={BTN_PRIMARY}>
        {busy ? t('listing.submitting') : t('listing.submit')}
      </button>
    </form>
  );
}
