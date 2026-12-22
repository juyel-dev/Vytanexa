import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { getMessages } from 'next-intl/server';
import { I18nProvider } from '@vytanexa/i18n/client';
import './globals.css';
import { cookies } from 'next/headers';
import { isValidLocale, defaultLocale, localeConfig } from '@/i18n/config';
import { ToastProvider } from '@/components/ui/Toast';

// Self-hosted variable fonts (SIL OFL 1.1, google/fonts repo) loaded via
// next/font/local, so builds no longer depend on the Google Fonts API at
// build time — that fetch failed a production build once (audit P2) with
// "Cannot read properties of null (reading '1')" in the google loader.
// Exposed as CSS variables consumed by globals.css and the admin Tailwind
// font stacks; add later-script fonts the same way instead of hard-coding
// family names. Bengali is the current default admin locale, so only Noto
// Sans Bengali is preloaded. When English becomes the default locale,
// flip the preload flags. Weight ranges mirror each file's fvar axes.
const notoSansBengali = localFont({
  src: './fonts/NotoSansBengali.ttf',
  weight: '100 900',
  variable: '--font-bengali-body',
  display: 'swap',
  preload: true,
});

const plusJakartaSans = localFont({
  src: './fonts/PlusJakartaSans.ttf',
  weight: '200 800',
  variable: '--font-sans',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: 'Vytanexa Admin',
  description: 'Vytanexa Admin Panel — internal operator tool, not indexed.',
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // See apps/web/src/app/layout.tsx's comment — identical pattern.
  const rawLocale = (await cookies()).get('locale')?.value;
  const locale = isValidLocale(rawLocale) ? rawLocale : defaultLocale;
  const messages = await getMessages();

  return (
    <html lang={locale} className={`${notoSansBengali.variable} ${plusJakartaSans.variable}`}>
      <body>
        <I18nProvider locale={locale} config={localeConfig} messages={messages}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
