'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { DoctorModeSwitchButton } from '@/components/doctor-portal/DoctorModeSwitchButton';
import { InstallStepsSheet } from '@/components/pwa/InstallStepsSheet';
import { useInstall } from '@/components/pwa/useInstall';
import { useT } from '@vytanexa/i18n/client';
import { useAuthMethods } from '@/lib/use-auth-methods';
import { useLocationNames } from '@/lib/use-location-names';
import { LANGUAGE_NAMES, useResolvedLocale } from '@/lib/i18n-client';
import {
  BarChart3,
  BookOpen,
  Bell,
  CalendarDays,
  ChevronRight,
  Copyright,
  Download,
  Droplet,
  FileText,
  FlaskConical,
  Globe,
  Heart,
  HelpCircle,
  History,
  Info,
  Languages,
  LifeBuoy,
  LogOut,
  MapPin,
  MessageCircle,
  Newspaper,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Siren,
  Sparkles,
  Star,
  Stethoscope,
  UserRound,
} from 'lucide-react';

type RowIcon = React.ComponentType<{ className?: string; strokeWidth?: number | string }>;

const CUSTOM_PAGE_ICONS = { ScrollText, ShieldCheck, MessageCircle, Globe } as const;
type MenuIconKey = keyof typeof CUSTOM_PAGE_ICONS;

/** Known CMS pages keep a fixed icon; anything else falls back to the admin's menu_icon. */
const PAGE_ICONS: Record<string, RowIcon> = {
  'about-vytanexa': Info,
  'about-us': Info,
  about: Info,
  support: LifeBuoy,
  faq: HelpCircle,
  'user-guide': BookOpen,
  terms: ScrollText,
  privacy: ShieldCheck,
  license: FileText,
  'copyright-notice': Copyright,
  'whats-new': Sparkles,
  changelog: History,
};

type CurrentUserView = {
  name: string | null;
  avatarUrl: string | null;
} | null;

type CustomPageLink = { slug: string; title: string; menu_icon: string | null };
type InformationSupportPage = CustomPageLink;

const APP_VERSION = '1.0.0';

/** Admin's menu_icon is free text: a Lucide key OR an emoji. */
function resolveMenuIcon(menuIcon: string | null): { icon?: RowIcon; emoji?: string } {
  const value = menuIcon?.trim();
  if (!value) return { icon: Globe };
  if (value in CUSTOM_PAGE_ICONS) return { icon: CUSTOM_PAGE_ICONS[value as MenuIconKey] };
  return value.length <= 8 ? { emoji: value } : { icon: Globe };
}

function pageIcon(page: CustomPageLink): { icon?: RowIcon; emoji?: string } {
  const known = PAGE_ICONS[page.slug.trim().toLowerCase()];
  return known ? { icon: known } : resolveMenuIcon(page.menu_icon);
}

/** On/Off for this device's push subscription; undefined while unknown or unsupported. */
function usePushStatus(): boolean | undefined {
  const [on, setOn] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!cancelled) setOn(Notification.permission === 'granted' && !!sub);
      } catch {
        // Status is a nicety; the row works without it.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return on;
}

export function MorePageClient({
  currentUser,
  customPages,
  infoSupportPages,
  showQA,
  showPolls,
  isDoctor,
  doctorPhotoUrl,
  doctorName,
}: {
  currentUser: CurrentUserView;
  customPages: CustomPageLink[];
  infoSupportPages: InformationSupportPage[];
  showQA: boolean;
  showPolls: boolean;
  isDoctor: boolean;
  doctorPhotoUrl: string | null;
  doctorName: string | null;
}) {
  const router = useRouter();
  const t = useT('more');
  const tc = useT('common');
  const tAccount = useT('account');
  const tSettings = useT('settings');
  const { canInstall, install, stepsOpen, closeSteps } = useInstall();
  const authMethods = useAuthMethods();
  const signInAvailable = !!authMethods && (authMethods.phone || authMethods.google);
  const { districtName } = useLocationNames();
  const language = useResolvedLocale();
  const pushOn = usePushStatus();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  /**
   * Clear only disposable caches. Keep precached app assets and emergency
   * content so offline emergency access remains available.
   */
  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(
          keys
            .filter((key) => !key.includes('precache') && key !== 'emergency-pages' && key !== 'emergency-data')
            .map((key) => window.caches.delete(key))
        );
      }
    } catch {
      // Cache cleanup is best-effort and must not interrupt the More page.
    } finally {
      setClearingCache(false);
    }
    setCacheCleared(true);
    window.setTimeout(() => setCacheCleared(false), 2500);
  };

  const findPage = (...slugs: string[]) => {
    for (const slug of slugs) {
      const found = infoSupportPages.find((page) => page.slug === slug);
      if (found) return found;
    }
    return undefined;
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const res = await fetch('/api/auth/signout', { method: 'POST' });
      if (!res.ok) throw new Error('signout failed');
      setConfirmSignOut(false);
      router.refresh();
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  };

  /**
   * Fixed slots from the design: a published page links to it, a missing one stays visible as a
   * non-clickable "Coming soon" row so the menu always looks the same.
   */
  const slot = (fallbackSlug: string, label: string, aliases: string[] = [], badge?: string) => {
    const page = findPage(fallbackSlug, ...aliases);
    const resolved = pageIcon(page ?? { slug: fallbackSlug, title: label, menu_icon: null });
    return page ? (
      <MenuRow
        key={fallbackSlug}
        href={'/page/' + page.slug}
        icon={resolved.icon}
        emoji={resolved.emoji}
        label={label}
        badge={badge}
      />
    ) : (
      <SoonRow key={fallbackSlug} icon={resolved.icon} label={label} soon={t('comingSoon')} />
    );
  };

  return (
    <div className="min-h-[calc(100dvh-theme(spacing.topbar)-theme(spacing.navbar))] bg-paper px-4 pb-24 pt-4">
      {!currentUser && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white px-4 py-3.5">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-neutral-900">{t('guestAccount')}</span>
            <span className="mt-0.5 block text-[12px] text-neutral-500">{t('guestMode')}</span>
          </span>
          {signInAvailable && (
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-brand-600 px-4 text-[13px] font-semibold text-white active:bg-brand-700"
            >
              {t('signInOrCreateAccount')}
            </Link>
          )}
        </div>
      )}

      {currentUser && (
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
          <div className="flex min-h-[72px] items-center gap-2">
            <Link
              href="/account"
              className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-offset-[-2px]"
            >
              <UserAvatar src={currentUser.avatarUrl} name={currentUser.name} className="h-11 w-11 text-[18px]" />
              <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-neutral-900">
                {currentUser.name ?? tAccount('defaultUserName')}
              </span>
              {!isDoctor && <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />}
            </Link>
            {isDoctor && (
              <div className="shrink-0 pr-3">
                <DoctorModeSwitchButton variant="avatar" photoUrl={doctorPhotoUrl} name={doctorName} />
              </div>
            )}
          </div>
          <MenuRow href="/account/profile" icon={UserRound} label={t('editProfile')} />
        </div>
      )}

      <MenuSection title={t('sections.health')}>
        <MenuRow href="/emergency" icon={Siren} label={t('emergencyServices')} tone="emergency" />
        <MenuRow href="/symptoms" icon={Stethoscope} label={t('symptoms')} />
        <MenuRow href="/health/lab-tests" icon={FlaskConical} label={t('labTests')} />
        <MenuRow href="/health/blood-services" icon={Droplet} label={t('bloodServices')} />
      </MenuSection>

      <MenuSection title={t('sections.community')}>
        <MenuRow href="/community/articles" icon={Newspaper} label={t('healthMagazine')} />
        {showQA && <MenuRow href="/community/qa" icon={HelpCircle} label={t('communityQa')} />}
        {showPolls && <MenuRow href="/community/polls" icon={BarChart3} label={t('healthPolls')} />}
      </MenuSection>

      {currentUser && (
        <MenuSection title={t('sections.myActivity')}>
          <MenuRow href="/account/favorites" icon={Heart} label={tAccount('rows.favorites')} />
          <MenuRow href="/account/history" icon={CalendarDays} label={t('appointmentRequests')} />
          <MenuRow href="/account/qa" icon={MessageCircle} label={t('myQuestions')} />
          <MenuRow href="/account/reviews" icon={Star} label={tAccount('rows.myReviews')} />
        </MenuSection>
      )}

      <MenuSection title={t('sections.preferences')}>
        <MenuRow href="/preferences/location" icon={MapPin} label={t('location')} value={districtName ?? undefined} />
        <MenuRow
          href="/preferences/language"
          icon={Languages}
          label={t('language')}
          value={LANGUAGE_NAMES[language] ?? language}
        />
        <MenuRow
          href="/preferences/notifications"
          icon={Bell}
          label={t('notifications')}
          value={pushOn === undefined ? undefined : pushOn ? t('statusOn') : t('statusOff')}
        />
      </MenuSection>

      <MenuSection title={t('sections.help')}>
        {slot('support', t('support'))}
        {slot('faq', t('faq'))}
        {slot('user-guide', t('userGuide'))}
      </MenuSection>

      <MenuSection title={t('sections.about')}>
        {slot('about-vytanexa', t('aboutVytanexa'), ['about-us', 'about'])}
        {slot('whats-new', t('whatsNew'), [], t('newBadge'))}
        {slot('changelog', t('changelog'))}
      </MenuSection>

      {customPages.length > 0 && (
        <MenuSection title={t('sections.explore')}>
          {customPages.map((page) => {
            const resolved = resolveMenuIcon(page.menu_icon);
            return (
              <MenuRow
                key={page.slug}
                href={'/page/' + page.slug}
                icon={resolved.icon}
                emoji={resolved.emoji}
                label={page.title}
              />
            );
          })}
        </MenuSection>
      )}

      <MenuSection title={t('sections.legal')}>
        {slot('privacy', t('privacyPolicy'))}
        {slot('terms', t('termsOfUse'))}
        {slot('license', t('license'))}
        {slot('copyright-notice', t('copyrightNotice'))}
      </MenuSection>

      <MenuSection title={t('sections.appAndData')}>
        {canInstall && (
          <button type="button" onClick={() => void install()} className={ROW_CLASS}>
            <RowContent icon={Download} label={t('installApp')} />
          </button>
        )}
        {currentUser && <MenuRow href="/app-settings" icon={Download} label={t('downloadMyData')} />}
        <button
          type="button"
          onClick={() => void handleClearCache()}
          disabled={clearingCache}
          className={ROW_CLASS}
          aria-live="polite"
        >
          <IconTile icon={RefreshCw} />
          <span className="min-w-0 flex-1 text-[15px] font-medium text-neutral-900">
            {clearingCache ? '…' : cacheCleared ? tSettings('cacheCleared') : t('clearCache')}
          </span>
        </button>
        <div className="flex min-h-[56px] items-center gap-3.5 px-4 py-2.5">
          <IconTile icon={Info} />
          <span className="min-w-0 flex-1 text-[15px] font-medium text-neutral-900">{t('appVersionLabel')}</span>
          <span className="text-[13px] text-neutral-500">v{APP_VERSION}</span>
        </div>
      </MenuSection>

      {currentUser && (
        <>
          <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2.5 text-left text-[15px] font-medium text-emergency-600 transition-colors hover:bg-emergency-50 active:bg-emergency-50 focus-visible:outline-offset-[-2px]"
            >
              <IconTile icon={LogOut} tone="emergency" />
              {t('signOut')}
            </button>
          </div>
          <div className="mt-4 text-center">
            <Link
              href="/account#delete-account"
              className="inline-flex min-h-[44px] items-center px-3 text-[13px] font-medium text-emergency-600 underline underline-offset-2"
            >
              {t('deleteAccount')}
            </Link>
          </div>
        </>
      )}

      <InstallStepsSheet open={stepsOpen} onClose={closeSteps} />

      {confirmSignOut && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 px-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('signOutConfirm')}
            className="w-full max-w-sm rounded-2xl bg-white p-5"
          >
            <p className="mb-4 text-center text-[15px] font-semibold text-neutral-900">
              {t('signOutConfirm')}
            </p>
            {signOutError && (
              <p role="alert" className="mb-3 text-center text-[12px] text-emergency-600">{tc('error')}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setConfirmSignOut(false);
                  setSignOutError(false);
                }}
                className="h-11 flex-1 rounded-md border border-neutral-200 text-[14px] font-semibold text-neutral-700"
              >
                {tc('cancel')}
              </button>
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="h-11 flex-1 rounded-md bg-emergency-600 text-[14px] font-semibold text-white disabled:opacity-60"
              >
                {signingOut ? '...' : t('signOut')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ROW_CLASS =
  'flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-offset-[-2px]';

type Tone = 'default' | 'emergency';

function MenuSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="px-2 pb-2 text-[13px] font-semibold text-neutral-600">{title}</h2>
      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
        {children}
      </div>
    </section>
  );
}

/** Soft square tile behind each row icon. */
function IconTile({
  icon: Icon,
  emoji,
  tone = 'default',
}: {
  icon?: RowIcon;
  emoji?: string;
  tone?: Tone;
}) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
        tone === 'emergency' ? 'bg-emergency-50 text-emergency-600' : 'bg-neutral-100 text-neutral-600'
      }`}
    >
      {Icon ? (
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <span className="text-[16px] leading-none" aria-hidden="true">{emoji}</span>
      )}
    </span>
  );
}

function RowContent({
  icon,
  emoji,
  label,
  value,
  badge,
  tone,
}: {
  icon?: RowIcon;
  emoji?: string;
  label: string;
  value?: string;
  badge?: string;
  tone?: Tone;
}) {
  return (
    <>
      <IconTile icon={icon} emoji={emoji} tone={tone} />
      <span className="min-w-0 flex-1 break-words text-[15px] font-medium text-neutral-900">{label}</span>
      {badge && (
        <span className="shrink-0 rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-semibold text-white">{badge}</span>
      )}
      {value && <span className="max-w-[40%] shrink-0 truncate text-[13px] text-neutral-500">{value}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
    </>
  );
}

function SoonRow({ icon, label, soon }: { icon?: RowIcon; label: string; soon: string }) {
  return (
    <div className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2.5" aria-disabled="true">
      <span className="opacity-60">
        <IconTile icon={icon} />
      </span>
      <span className="min-w-0 flex-1 break-words text-[15px] font-medium text-neutral-500">{label}</span>
      <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-500">{soon}</span>
    </div>
  );
}

function MenuRow({
  href,
  icon,
  emoji,
  label,
  value,
  badge,
  tone,
}: {
  href: string;
  icon?: RowIcon;
  emoji?: string;
  label: string;
  value?: string;
  badge?: string;
  tone?: Tone;
}) {
  return (
    <Link href={href} className={ROW_CLASS}>
      <RowContent icon={icon} emoji={emoji} label={label} value={value} badge={badge} tone={tone} />
    </Link>
  );
}
