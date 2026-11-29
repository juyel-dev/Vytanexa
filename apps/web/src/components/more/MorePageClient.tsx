'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocationNames } from '@/lib/use-location-names';
import { useResolvedLocale } from '@/lib/i18n-client';
import { LanguagePills } from './LanguagePills';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { InstallStepsSheet } from '@/components/pwa/InstallStepsSheet';
import { useInstall } from '@/components/pwa/useInstall';
import { useT } from '@vytanexa/i18n/client';
import { useAuthMethods } from '@/lib/use-auth-methods';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import {
  Heart,
  User,
  ClipboardList,
  Stethoscope,
  FlaskConical,
  Download,
  Droplet,
  Siren,
  Newspaper,
  HelpCircle,
  BarChart3,
  Globe,
  Languages,
  LogOut,
  MapPin,
  Bell,
  Lock,
  MessageCircle,
  ScrollText,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

type MenuIconKey = keyof typeof CUSTOM_PAGE_ICONS;
const CUSTOM_PAGE_ICONS = { ScrollText, ShieldCheck, MessageCircle, Globe } as const;

type CurrentUserView = {
  name: string | null;
  phone: string | null;
  avatarUrl: string | null;
} | null;

type CustomPageLink = { slug: string; title: string; menu_icon: string | null };

const APP_VERSION = '1.0.0';

/** Spec § S16: "masked phone". Keeps the first 3 and last 2 characters
 *  (e.g. `+91•••••••••10`) so the number isn't readable to anyone glancing
 *  at the screen — it was previously shown in full. */
function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 3)}${'•'.repeat(phone.length - 5)}${phone.slice(-2)}`;
}

/** Admin's `menu_icon` is free text: a Lucide key OR an emoji (the admin
 *  Menu Manager previews it as an emoji). The web used to ignore emoji and
 *  show a generic globe for every custom page. */
function resolveMenuIcon(menuIcon: string | null): {
  icon?: React.ComponentType<{ className?: string }>;
  emoji?: string;
} {
  const value = menuIcon?.trim();
  if (!value) return { icon: Globe };
  if (value in CUSTOM_PAGE_ICONS) return { icon: CUSTOM_PAGE_ICONS[value as MenuIconKey] };
  return value.length <= 8 ? { emoji: value } : { icon: Globe };
}

/**
 * More Page — VYTANEXA-BLUEPRINT.md § S16. Grouped sections exactly
 * per the spec's mockup: account, health tools, community, custom
 * pages (data-driven, admin-extensible), settings, support. Server
 * Component (`app/(main)/more/page.tsx`) resolves auth state and
 * passes it down — this client component only needs interactivity
 * for the sign-out confirm dialog, so it stays deliberately light
 * (no direct Supabase import — see `/api/auth/signout`'s comment).
 */
export function MorePageClient({
  currentUser,
  customPages,
  showQA,
  showPolls,
}: {
  currentUser: CurrentUserView;
  customPages: CustomPageLink[];
  showQA: boolean;
  showPolls: boolean;
}) {
  const router = useRouter();
  const t = useT('more');
  const tc = useT('common');
  const tAccount = useT('account');
  const tSettings = useT('settings');
  const tEmergency = useT('emergency');
  const tHome = useT('home');
  const tQa = useT('qa');
  const tFooter = useT('footer');
  const tRibbon = useT('pwa.ribbon');
  const { canInstall, install, stepsOpen, closeSteps } = useInstall();
  // TODO.md Phase 9.2: the "ভাষা"/"অবস্থান" rows below used to show a
  // hardcoded "বাংলা" and no value at all, respectively — regardless
  // of what the user had actually set. `language` comes from the
  // server (users.preferred_language, same source SettingsClient.tsx
  // uses); `districtName` is read the same way SettingsClient reads
  // it — client-side from the location store, since that (not
  // users.default_location_id, a separate account-profile field) is
  // the "current active location" concept used app-wide.
  const { districtName } = useLocationNames();
  // Real current language (cookie-driven). The profile value was always
  // 'bn' for guests and stale for signed-in users on another device.
  const language = useResolvedLocale();
  const authMethods = useAuthMethods();
  const signInAvailable = !!authMethods && (authMethods.phone || authMethods.google);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(false);
    // Previously the dialog closed and the page refreshed regardless of the
    // outcome, so a failed sign-out (network / server error) looked like a
    // success. Keep the dialog open with an error until it really worked.
    try {
      const res = await fetch('/api/auth/signout', { method: 'POST' });
      if (!res.ok) throw new Error(`status ${res.status}`);
      setConfirmSignOut(false);
      router.refresh();
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    // pb-24 keeps the last row + version line clear of the floating
    // emergency button; min-h fills the viewport so the paper tone doesn't
    // stop mid-screen on short lists.
    <div className="min-h-[calc(100dvh-theme(spacing.topbar)-theme(spacing.navbar))] bg-paper px-4 pb-24 pt-4">
      {/* Account header */}
      {currentUser ? (
        <Link
          href="/account"
          className="flex items-center gap-3.5 rounded-2xl border border-neutral-200/80 bg-white px-4 py-3.5 transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-offset-[-2px]"
        >
          <UserAvatar src={currentUser.avatarUrl} name={currentUser.name} className="h-11 w-11 text-[18px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-neutral-900">
              {t('welcome', { name: currentUser.name ?? tAccount('defaultUserName') })}
            </p>
            {currentUser.phone && (
              <p className="text-[13px] text-neutral-500">{maskPhone(currentUser.phone)}</p>
            )}
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
        </Link>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white px-4 py-3.5">
          <p className="text-[15px] font-semibold text-neutral-800">{t('guestMode')}</p>
          {signInAvailable && (
            <Link
              href="/auth/login"
              className="shrink-0 rounded-full bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white active:bg-brand-700"
            >
              {t('signIn')}
            </Link>
          )}
        </div>
      )}

      {canInstall && (
        <button
          type="button"
          onClick={() => void install()}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-brand-600/15 bg-gradient-to-r from-brand-50 via-white to-white px-3.5 py-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Download className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold text-neutral-900">{tFooter('installApp')}</span>
            <span className="mt-0.5 block text-[12px] text-neutral-500">{tRibbon('subtitle')}</span>
          </span>
          <span className="shrink-0 rounded-lg bg-brand-600 px-3 py-2 text-[12px] font-bold text-white shadow-sm">
            {tRibbon('install')}
          </span>
        </button>
      )}

      {currentUser && (
        <MenuSection title={tAccount('pageTitle')}>
          <MenuRow href="/account/favorites" icon={Heart} label={tAccount('rows.favorites')} />
          <MenuRow href="/account" icon={User} label={t('profile')} />
          <MenuRow href="/account/history" icon={ClipboardList} label={tAccount('rows.appointmentHistory')} />
        </MenuSection>
      )}

      <MenuSection title={t('sections.healthTools')}>
        <MenuRow href="/symptoms" icon={Stethoscope} label={t('symptoms')} />
        <MenuRow href="/health/lab-tests" icon={FlaskConical} label={t('labTests')} />
        <MenuRow href="/health/blood-services" icon={Droplet} label={tEmergency('fab.bloodService')} />
        <MenuRow href="/emergency" icon={Siren} label={tEmergency('pageTitle')} />
      </MenuSection>

      <MenuSection title={t('sections.community')}>
        <MenuRow href="/community/articles" icon={Newspaper} label={tHome('sectionLabels.articles')} />
        {showQA && <MenuRow href="/community/qa" icon={HelpCircle} label={tQa('heading')} />}
        {showPolls && <MenuRow href="/community/polls" icon={BarChart3} label={t('polls')} />}
      </MenuSection>

      {customPages.length > 0 && (
        <MenuSection title={t('sections.info')}>
          {customPages.map((page) => {
            const { icon, emoji } = resolveMenuIcon(page.menu_icon);
            return (
              <MenuRow
                key={page.slug}
                href={`/page/${page.slug}`}
                icon={icon}
                emoji={emoji}
                label={page.title}
              />
            );
          })}
        </MenuSection>
      )}

      <MenuSection title={tSettings('title')}>
        {/* Language is changed in place (no sheet): one tap, same behaviour
            as Settings → Language. Three pills don't fit beside the label on
            phones, so they sit on their own line, aligned with the label text. */}
        <div className="flex flex-col gap-2.5 px-4 py-3">
          <span className="flex items-center gap-3.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center text-neutral-500">
              <Languages className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[15px] font-medium text-neutral-900">{tSettings('language')}</span>
          </span>
          <div className="pl-[38px]">
            <LanguagePills
              current={language}
              isSignedIn={!!currentUser}
              label={tSettings('language')}
            />
          </div>
        </div>
        <MenuRow
          href="/settings"
          icon={MapPin}
          label={tSettings('location')}
          subtitle={districtName ?? tc('select')}
        />
        <MenuRow
          href="/notifications"
          icon={Bell}
          label={tc('notifications')}
          trailing={<NotificationBadge />}
        />
        <MenuRow href="/settings" icon={Lock} label={tSettings('privacy')} />

      </MenuSection>

      <MenuSection title={t('sections.support')}>
        <MenuRow href="/page/support" icon={MessageCircle} label={t('support')} />
        <MenuRow href="/page/terms" icon={ScrollText} label={t('terms')} />
        <MenuRow href="/page/privacy" icon={ShieldCheck} label={t('privacyPolicy')} />
      </MenuSection>

      {currentUser && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="flex min-h-[56px] w-full items-center gap-3.5 px-4 text-left text-[15px] font-medium text-emergency-600 transition-colors hover:bg-emergency-50 active:bg-emergency-50 focus-visible:outline-offset-[-2px]"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center">
              <LogOut className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
            {t('signOut')}
          </button>
        </div>
      )}

      <p className="pt-6 text-center text-[12px] text-neutral-500">{t('appVersion', { version: APP_VERSION })}</p>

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

/** A titled group: small heading above, rows inside one white rounded card
 *  separated by hairline dividers (issue #82 reference layout). */
function MenuSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="px-2 pb-2 text-[12px] font-semibold uppercase tracking-wider text-neutral-600">
        {title}
      </h2>
      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
        {children}
      </div>
    </section>
  );
}

type RowIcon = React.ComponentType<{ className?: string; strokeWidth?: number | string }>;

const ROW_CLASS =
  'flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-offset-[-2px]';

function RowContent({
  icon: Icon,
  emoji,
  label,
  subtitle,
  trailing,
  chevron = true,
}: {
  icon?: RowIcon;
  emoji?: string;
  label: string;
  /** Second, muted line (e.g. the current value of a setting). */
  subtitle?: string;
  /** Optional element at the end of the row (e.g. an unread badge). */
  trailing?: React.ReactNode;
  chevron?: boolean;
}) {
  return (
    <>
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center text-neutral-500">
        {Icon ? (
          <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />
        ) : (
          <span className="text-[20px] leading-none" aria-hidden="true">
            {emoji}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-medium text-neutral-900">{label}</span>
        {subtitle && (
          <span className="mt-0.5 block truncate text-[13px] text-neutral-500">{subtitle}</span>
        )}
      </span>
      {trailing}
      {chevron && <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />}
    </>
  );
}

function MenuRow({
  href,
  ...content
}: {
  href: string;
  icon?: RowIcon;
  emoji?: string;
  label: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <Link href={href} className={ROW_CLASS}>
      <RowContent {...content} />
    </Link>
  );
}
