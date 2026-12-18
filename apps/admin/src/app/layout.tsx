import type { Metadata } from 'next';
import { Noto_Sans_Bengali, Plus_Jakarta_Sans } from 'next/font/google';
import { getMessages } from 'next-intl/server';
import { I18nProvider } from '@vytanexa/i18n/client';
import './globals.css';
import { cookies } from 'next/headers';
import { isValidLocale, defaultLocale, localeConfig } from '@/i18n/config';
import { ToastProvider } from '@/components/ui/Toast';

// Self-hosted via next/font (no external request at runtime). Exposed as CSS
// variables consumed by globals.css and the admin Tailwind font stacks; add
// later-script fonts the same way instead of hard-coding family names.
// Bengali is the current default admin locale, so only Noto Sans Bengali is
// preloaded. When English becomes the default locale, flip the preload flags.
const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali-body',
  display: 'swap',
  preload: true,
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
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
  const rawLocale = cookies().get('locale')?.value;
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
