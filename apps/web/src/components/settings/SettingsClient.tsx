'use client';

import { PushToggle } from '@/components/pwa/PushToggle';
import { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ChevronRight, Lock, LogIn } from 'lucide-react';
import { LanguageSheet } from './LanguageSheet';
import { useLocationNames } from '@/lib/use-location-names';
import { LANGUAGE_NAMES, useResolvedLocale } from '@/lib/i18n-client';
import { useT } from '@vytanexa/i18n/client';
import { useAuthMethods } from '@/lib/use-auth-methods';

// LocationPickerSheet pulls in the browser Supabase client for district/state
// queries, so keep it out of the initial bundle until the sheet is opened.
const LocationPickerSheet = dynamic(
  () => import('@/components/layout/LocationPickerSheet').then((m) => m.LocationPickerSheet),
  { ssr: false }
);

type NotificationPrefs = { general: boolean; emergency: boolean; articles: boolean; doctor_nudges?: boolean };
type SettingsSection = 'preferences' | 'language' | 'location' | 'notifications' | 'app-settings';

/**
 * Shared settings controls. Menu shortcuts may request one focused control;
 * the Preferences and App Settings routes retain their compact landing views.
 */
export function SettingsClient({
  section,
  isSignedIn,
  initialPrefs,
  isDoctor = false,
}: {
  section: SettingsSection;
  isSignedIn: boolean;
  initialPrefs: NotificationPrefs;
  /** Shows the reminders switch, which only matters to a doctor with a console. */
  isDoctor?: boolean;
}) {
  const { districtName } = useLocationNames();
  const t = useT('settings');
  const tCommon = useT('common');
  const [languageOpen, setLanguageOpen] = useState(section === 'language');
  const [locationOpen, setLocationOpen] = useState(section === 'location');
  const language = useResolvedLocale();
  const authMethods = useAuthMethods();
  const signInAvailable = !!authMethods && (authMethods.phone || authMethods.google);
  const [prefs, setPrefs] = useState(initialPrefs);
  const [exportSent, setExportSent] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [toggleError, setToggleError] = useState(false);

  const showLanguage = section === 'preferences' || section === 'language';
  const showLocation = section === 'preferences' || section === 'location';
  const showNotifications = section === 'preferences' || section === 'notifications';

  const handleToggle = async (key: 'general' | 'articles' | 'doctor_nudges') => {
    const nextValue = key === 'doctor_nudges' ? prefs.doctor_nudges === false : !prefs[key];
    setToggleError(false);
    setPrefs((previous) => ({ ...previous, [key]: nextValue }));

    try {
      const response = await fetch('/api/account/notification-prefs', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: nextValue }),
      });
      if (!response.ok) throw new Error('Unable to update notification preferences');
    } catch {
      setPrefs((previous) => ({ ...previous, [key]: !nextValue }));
      setToggleError(true);
    }
  };

  const handleDataExport = async () => {
    if (exporting || exportSent) return;
    setExporting(true);
    setExportFailed(false);

    try {
      const response = await fetch('/api/account/data-export-request', { method: 'POST' });
      if (!response.ok) throw new Error('Unable to request data export');
      setExportSent(true);
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="bg-paper px-4 pb-10 pt-3">
      {showLanguage && (
        <Card id="language">
          <SettingsRow
            id="language-setting"
            icon="🌐"
            label={t('language')}
            value={LANGUAGE_NAMES[language] ?? language}
            onClick={() => setLanguageOpen(true)}
          />
        </Card>
      )}

      {showLanguage && (
        <LanguageSheet
          open={languageOpen}
          onClose={() => setLanguageOpen(false)}
          currentLanguage={language}
          isSignedIn={isSignedIn}
        />
      )}

      {showLocation && (
        <Card id="location">
          <SettingsRow
            id="location-setting"
            icon="📍"
            label={t('location')}
            value={districtName ?? tCommon('select')}
            onClick={() => setLocationOpen(true)}
          />
          <LocationPickerSheet open={locationOpen} onClose={() => setLocationOpen(false)} />
        </Card>
      )}

      {showNotifications && <PushToggle compact={section === 'preferences'} />}

      {showNotifications && (
        <Card id="notifications" title={t('notifications')}>
          {isSignedIn ? (
            <>
              <ToggleRow
                label={t('notifGeneral')}
                description={t('notifGeneralDesc')}
                checked={prefs.general}
                onChange={() => handleToggle('general')}
              />
              <ToggleRow label={t('notifEmergency')} description={t('notifEmergencyDesc')} checked locked />
              <ToggleRow
                label={t('notifArticles')}
                description={t('notifArticlesDesc')}
                checked={prefs.articles}
                onChange={() => handleToggle('articles')}
              />
              {isDoctor && (
                <ToggleRow
                  label={t('notifDoctorNudges')}
                  description={t('notifDoctorNudgesDesc')}
                  checked={prefs.doctor_nudges !== false}
                  onChange={() => handleToggle('doctor_nudges')}
                />
              )}
              {toggleError && (
                <p role="alert" className="pb-2 text-[13px] text-emergency-600">{tCommon('error')}</p>
              )}
            </>
          ) : signInAvailable ? (
            <Link
              href="/auth/login"
              className="my-3 flex min-h-[48px] items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-[14px] font-semibold text-brand-700 active:opacity-80"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('signInForNotifications')}
            </Link>
          ) : null}
        </Card>
      )}

      {section === 'app-settings' && (
        isSignedIn ? (
          <Card id="download-data" title={t('privacy')}>
            <button
              type="button"
              onClick={() => void handleDataExport()}
              disabled={exportSent || exporting}
              className="flex min-h-[52px] w-full items-center justify-between text-left disabled:opacity-60"
            >
              <span className="text-[15px] text-neutral-900">
                {exportSent ? t('exportRequestSent') : exporting ? '…' : t('downloadMyData')}
              </span>
              {!exportSent && <ChevronRight className="h-4 w-4 text-neutral-300" />}
            </button>
            {exportFailed && <p role="alert" className="pb-2 text-[13px] text-emergency-600">{tCommon('error')}</p>}
          </Card>
        ) : signInAvailable ? (
          <Link
            href="/auth/login"
            className="block rounded-lg bg-brand-50 px-3 py-3 text-[14px] font-semibold text-brand-700"
          >
            {t('signInForAppSettings')}
          </Link>
        ) : null
      )}
    </div>
  );
}

function SettingsRow({
  id,
  icon,
  label,
  value,
  onClick,
}: {
  id?: string;
  icon: string;
  label: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      className="scroll-mt-24 flex min-h-[52px] w-full items-center justify-between"
    >
      <span className="text-[15px] text-neutral-900">
        {icon} {label}
      </span>
      <span className="flex items-center gap-1 text-[13px] text-neutral-500">
        {value}
        <ChevronRight className="h-4 w-4 text-neutral-300" />
      </span>
    </button>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  locked,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange?: () => void;
  locked?: boolean;
}) {
  const t = useT('settings');

  return (
    <div className="flex min-h-[64px] items-center justify-between gap-4 py-3">
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[15px] font-medium text-neutral-900">
          {label}
          {locked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {t('locked')}
            </span>
          )}
        </span>
        {description && <span className="mt-0.5 block text-[13px] leading-5 text-neutral-500">{description}</span>}
      </span>
      <button
        type="button"
        onClick={locked ? undefined : onChange}
        disabled={locked}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={[
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
          checked ? 'bg-brand-600' : 'bg-neutral-300',
          locked ? 'cursor-not-allowed opacity-60' : '',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none',
            checked ? 'translate-x-5' : 'translate-x-0',
          ].join(' ')}
        />
      </button>
    </div>
  );
}

/** A titled group in one white rounded card, matching the More page. */
function Card({ id, title, children }: { id?: string; title?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-5 scroll-mt-24 first:mt-3">
      {title && <h2 className="px-2 pb-2 text-[13px] font-semibold text-neutral-600">{title}</h2>}
      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white px-4">
        {children}
      </div>
    </section>
  );
}
