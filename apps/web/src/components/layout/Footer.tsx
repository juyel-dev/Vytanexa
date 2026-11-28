import Image from 'next/image';
import Link from 'next/link';
import { Facebook, Globe, Instagram, Mail, Phone, ShieldCheck, Twitter, Youtube } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getT } from '@vytanexa/i18n/server';
import { createPublicClient } from '@/lib/supabase/public';
import { FooterInstallButton } from './FooterInstallButton';
import packageJson from '../../../package.json';

type FooterLink = { label: string; href: string };
type SocialLinks = Record<string, string>;
type Item = { label: string; href: string; external?: boolean };

const SOCIAL: Record<string, { name: string; Icon: LucideIcon }> = {
  facebook: { name: 'Facebook', Icon: Facebook },
  instagram: { name: 'Instagram', Icon: Instagram },
  twitter: { name: 'X', Icon: Twitter },
  youtube: { name: 'YouTube', Icon: Youtube },
};

const LINK_CLASS =
  'flex min-h-[40px] items-center text-[13px] text-neutral-700 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded';

function FooterLinks({ title, items }: { title: string; items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={title}>
      <h2 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.href + item.label}>
            {item.external ? (
              <a href={item.href} className={LINK_CLASS} target="_blank" rel="noopener noreferrer">
                {item.label}
              </a>
            ) : (
              <Link href={item.href} className={LINK_CLASS}>
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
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
    { label: t('doctors'), href: '/doctors' },
    { label: t('hospitals'), href: '/hospitals' },
    { label: t('labTests'), href: '/health/lab-tests' },
    { label: t('symptoms'), href: '/symptoms' },
  ];
  const community: Item[] = [
    { label: t('articles'), href: '/community/articles' },
    { label: t('qa'), href: '/community/qa' },
    { label: t('polls'), href: '/community/polls' },
    { label: t('bloodServices'), href: '/health/blood-services' },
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
    <footer className="mt-6 border-t border-neutral-200 bg-white px-4 pb-6 pt-5">
      <div className="flex items-center gap-3">
        <Image
          src="/brand/vytanexa-symbol.svg"
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-xl bg-brand-50 p-1.5"
        />
        <div className="min-w-0">
          <p className="font-bengali-display text-[16px] font-bold leading-tight text-brand-600">{appName}</p>
          <p className="text-[12px] text-neutral-500">{tCommon('tagline')}</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-neutral-600">{t('mission')}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
          <ShieldCheck className="h-3 w-3" aria-hidden />
          {t('trustVerified')}
        </span>
        <span className="rounded-full bg-life-50 px-2.5 py-1 text-[11px] font-semibold text-life-700">
          {t('trustFree')}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-x-4">
        <FooterLinks title={t('explore')} items={explore} />
        <FooterLinks title={t('community')} items={community} />
      </div>

      {email && (
        <a
          href={mail(t('mailPartnerSubject'))}
          className="mt-5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 px-4 py-3 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
        >
          <span className="min-w-0 flex-1 text-[12px] text-white/85">
            <b className="block text-[14px] text-white">{t('partnerTitle')}</b>
            {t('partnerBody')}
          </span>
          <span className="shrink-0 rounded-full bg-white px-3 py-2 text-[12px] font-bold text-brand-700">
            {t('partnerCta')} →
          </span>
        </a>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-4 border-t border-neutral-100 pt-4">
        <FooterLinks title={t('help')} items={help} />
        <FooterLinks title={t('legal')} items={legal} />
      </div>

      {(social.length > 0 || phone || email) && (
        <div className="mt-4 border-t border-neutral-100 pt-4">
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={t('connect')}>
              {social.map(([key, url]) => {
                const meta = SOCIAL[key] ?? { name: key, Icon: Globe };
                return (
                  <li key={key}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('social', { name: meta.name })}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                    >
                      <meta.Icon className="h-5 w-5" aria-hidden />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-2">
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={`${LINK_CLASS} gap-3`}>
                <Phone className="h-4 w-4 text-brand-600" aria-hidden />
                {phone}
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className={`${LINK_CLASS} gap-3`}>
                <Mail className="h-4 w-4 text-brand-600" aria-hidden />
                {email}
              </a>
            )}
          </div>
        </div>
      )}

      <FooterInstallButton />

      <p className="mt-4 rounded-xl bg-neutral-50 px-3 py-2.5 text-[11px] leading-relaxed text-neutral-600">
        <b className="text-neutral-800">{t('disclaimerTitle')}</b> {t('disclaimer')}
      </p>

      <p className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-400">
        <span>
          © {new Date().getFullYear()} {appName}
        </span>
        <span>
          v{packageJson.version} · {t('madeIn')}
        </span>
      </p>
    </footer>
  );
}
