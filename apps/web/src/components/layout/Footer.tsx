import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  Droplet,
  Facebook,
  FlaskConical,
  Globe,
  Info,
  Instagram,
  Mail,
  MapPin,
  MessageCircleQuestion,
  Newspaper,
  Phone,
  ShieldCheck,
  Stethoscope,
  Twitter,
  Youtube,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getT } from '@vytanexa/i18n/server';
import { createPublicClient } from '@/lib/supabase/public';
import { FooterInstallButton } from './FooterInstallButton';
import packageJson from '../../../package.json';

type FooterLink = { label: string; href: string };
type SocialLinks = Record<string, string>;
type Item = { label: string; href: string; external?: boolean; Icon?: LucideIcon };

const SOCIAL: Record<string, { name: string; Icon: LucideIcon }> = {
  facebook: { name: 'Facebook', Icon: Facebook },
  instagram: { name: 'Instagram', Icon: Instagram },
  twitter: { name: 'X', Icon: Twitter },
  youtube: { name: 'YouTube', Icon: Youtube },
};

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';
const CARD = 'rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm';
const HEADING = 'mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500';

function ItemLink({ item, className }: { item: Item; className: string }) {
  const content = (
    <>
      {item.Icon && (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <item.Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 truncate">{item.label}</span>
    </>
  );
  return item.external ? (
    <a href={item.href} className={className} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    <Link href={item.href} className={className}>
      {content}
    </Link>
  );
}

/** Icon list: the primary navigation columns (Explore / Community). */
function NavColumn({ title, items }: { title: string; items: Item[] }) {
  return (
    <nav aria-label={title} className="min-w-0">
      <h2 className={HEADING}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <ItemLink
              item={item}
              className={`flex min-h-[44px] items-center gap-2.5 rounded-lg text-[13px] font-medium text-neutral-800 transition-colors hover:text-brand-600 ${FOCUS}`}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Quiet text list: secondary links (Help / Legal) with hairline separators. */
function TextColumn({ title, items }: { title: string; items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={title} className="min-w-0">
      <h2 className={HEADING}>{title}</h2>
      <ul className="divide-y divide-neutral-100">
        {items.map((item) => (
          <li key={item.href + item.label}>
            <ItemLink
              item={item}
              className={`flex min-h-[40px] items-center text-[13px] text-neutral-600 transition-colors hover:text-brand-600 ${FOCUS}`}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ContactRow({ href, Icon, children }: { href: string; Icon: LucideIcon; children: string }) {
  return (
    <a
      href={href}
      className={`flex min-h-[44px] items-center gap-3 rounded-lg text-[13px] font-medium text-neutral-800 transition-colors hover:text-brand-600 ${FOCUS}`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </a>
  );
}

/**
 * Footer — VYTANEXA-BLUEPRINT.md § S04 Footer (redesign, see ADR/issues #96-#98).
 *
 * Mobile-first, inside the centered 480px column. Deliberately does NOT repeat
 * what is already on screen elsewhere: no 108 strip (hero pill + FAB) and no
 * language switch (top bar). Red is not used here.
 *
 * Data: `app_settings` through the cookie-less public client (Next Data Cache,
 * ~5 min) instead of a per-request DB hit. Admin-written `social_links`,
 * `contact_*` and `footer_links` are honoured; built-in defaults guarantee
 * About/Privacy/Terms are always present (they live at /page/<slug>).
 * Contact-style links are mailto: built from `contact_email` and are hidden
 * when it is empty; #97/#98 will replace them with real flows.
 */
export async function Footer() {
  const supabase = createPublicClient();
  const t = await getT('footer');
  const tCommon = await getT('common');

  const { data: settings } = await supabase
    .from('app_settings')
    .select('app_name, social_links, footer_links, contact_phone, contact_email')
    .eq('id', 1)
    .single();

  const appName = settings?.app_name ?? 'Vytanexa';
  const email = settings?.contact_email?.trim() || '';
  const phone = settings?.contact_phone?.trim() || '';
  const socialLinks = (settings?.social_links as SocialLinks | null) ?? {};
  const adminLinks = (settings?.footer_links as FooterLink[] | null) ?? [];
  const mail = (subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

  const explore: Item[] = [
    { label: t('doctors'), href: '/doctors', Icon: Stethoscope },
    { label: t('hospitals'), href: '/hospitals', Icon: Building2 },
    { label: t('labTests'), href: '/health/lab-tests', Icon: FlaskConical },
    { label: t('symptoms'), href: '/symptoms', Icon: Activity },
  ];
  const community: Item[] = [
    { label: t('articles'), href: '/community/articles', Icon: Newspaper },
    { label: t('qa'), href: '/community/qa', Icon: MessageCircleQuestion },
    { label: t('polls'), href: '/community/polls', Icon: BarChart3 },
    { label: t('bloodServices'), href: '/health/blood-services', Icon: Droplet },
  ];
  const help: Item[] = [
    { label: t('about'), href: '/page/about-us' },
    ...(email
      ? [
          { label: t('contact'), href: mail(appName), external: false },
          { label: t('reportWrong'), href: mail(t('mailReportSubject')) },
          { label: t('feedback'), href: mail(t('mailFeedbackSubject')) },
        ]
      : []),
  ].map((i) => ({ ...i, external: i.href.startsWith('mailto:') ? true : undefined }));

  const defaults: Item[] = [
    { label: t('privacy'), href: '/page/privacy' },
    { label: t('terms'), href: '/page/terms' },
  ];
  const known = new Set(defaults.map((d) => d.href));
  const extras: Item[] = adminLinks
    .filter((l) => l?.href && l?.label && !known.has(l.href))
    .map((l) => ({ label: l.label, href: l.href, external: /^https?:/i.test(l.href) || undefined }));
  const legal = [...defaults, ...extras];

  const social = Object.entries(socialLinks).filter(([, url]) => Boolean(url));

  return (
    <footer className="mt-8 rounded-t-[28px] border-t border-neutral-200 bg-gradient-to-b from-brand-50 to-white px-4 pb-8 pt-6">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <Image
          src="/brand/vytanexa-symbol.svg"
          alt=""
          width={44}
          height={44}
          className="h-11 w-11 shrink-0 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-brand-600/10"
        />
        <div className="min-w-0">
          <p className="font-bengali-display text-[18px] font-bold leading-tight text-brand-600">{appName}</p>
          <p className="text-[12px] text-neutral-500">{tCommon('tagline')}</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-neutral-600">{t('mission')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-600/15">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          {t('trustVerified')}
        </span>
        <span className="inline-flex items-center rounded-full bg-life-50 px-3 py-1.5 text-[11px] font-semibold text-life-700">
          {t('trustFree')}
        </span>
      </div>

      {/* Primary navigation */}
      <div className={`mt-5 grid grid-cols-2 gap-x-3 ${CARD}`}>
        <NavColumn title={t('explore')} items={explore} />
        <NavColumn title={t('community')} items={community} />
      </div>

      {/* Partner CTA */}
      {email && (
        <a
          href={mail(t('mailPartnerSubject'))}
          className={`group relative mt-4 flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 px-4 py-3.5 text-white shadow-sm ${FOCUS} focus-visible:ring-offset-2`}
        >
          <Image
            src="/brand/vytanexa-symbol.svg"
            alt=""
            width={96}
            height={96}
            aria-hidden
            className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 opacity-[0.1] brightness-0 invert"
          />
          <span className="relative min-w-0 flex-1 text-[12px] text-white/85">
            <b className="block text-[15px] font-bold text-white">{t('partnerTitle')}</b>
            {t('partnerBody')}
          </span>
          <span className="relative inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-2 text-[12px] font-bold text-brand-700 transition-transform group-hover:translate-x-0.5">
            {t('partnerCta')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </a>
      )}

      {/* Secondary links */}
      <div className={`mt-4 grid grid-cols-2 gap-x-5 ${CARD}`}>
        <TextColumn title={t('help')} items={help} />
        <TextColumn title={t('legal')} items={legal} />
      </div>

      {/* Connect */}
      {(social.length > 0 || phone || email) && (
        <div className={`mt-4 ${CARD}`}>
          <h2 className={HEADING}>{t('connect')}</h2>
          {social.length > 0 && (
            <ul className="mb-1 mt-2 flex flex-wrap gap-2">
              {social.map(([key, url]) => {
                const meta = SOCIAL[key] ?? { name: key, Icon: Globe };
                return (
                  <li key={key}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('social', { name: meta.name })}
                      className={`flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600 transition-colors hover:bg-brand-600 hover:text-white ${FOCUS}`}
                    >
                      <meta.Icon className="h-5 w-5" aria-hidden />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
          {phone && (
            <ContactRow href={`tel:${phone.replace(/[^\d+]/g, '')}`} Icon={Phone}>
              {phone}
            </ContactRow>
          )}
          {email && (
            <ContactRow href={`mailto:${email}`} Icon={Mail}>
              {email}
            </ContactRow>
          )}
        </div>
      )}

      <FooterInstallButton />

      {/* Disclaimer */}
      <div className="mt-4 flex gap-2.5 rounded-xl border border-neutral-200 bg-white/70 p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
        <p className="text-[11px] leading-relaxed text-neutral-600">
          <b className="text-neutral-800">{t('disclaimerTitle')}</b> {t('disclaimer')}
        </p>
      </div>

      {/* Legal line */}
      <div className="mt-5 flex flex-col items-center gap-1 text-center text-[11px] text-neutral-400">
        <p>
          © {new Date().getFullYear()} {appName} · v{packageJson.version}
        </p>
        <p className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3" aria-hidden />
          {t('madeIn')}
        </p>
      </div>
    </footer>
  );
}
