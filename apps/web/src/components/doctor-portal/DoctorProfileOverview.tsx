'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Bell,
  ChevronRight,
  CircleHelp,
  MapPin,
  MessageCircle,
  Settings,
  Share2,
  Star,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';

type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

type ToolItem = {
  label: string;
  href?: string;
  hint?: string;
  Icon: LucideIcon;
  comingSoon?: boolean;
  disabled?: boolean;
};

type Props = {
  name: string;
  slug: string;
  photoUrl: string | null;
  specialty: string | null;
  degrees: string[];
  experienceYears: number;
  status: VerificationStatus;
  hidden: boolean;
  registrationUnverified: boolean;
  views: number;
  chambers: number;
  completeness: number;
};

const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified: 'bg-life-50 text-life-700',
  pending: 'bg-amber-50 text-amber-700',
  rejected: 'bg-emergency-50 text-emergency-700',
  suspended: 'bg-neutral-100 text-neutral-700',
};

function ToolRow({ item, comingSoonLabel }: { item: ToolItem; comingSoonLabel: string }) {
  const content = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
        <item.Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-neutral-900">{item.label}</span>
        {item.hint && <span className="mt-0.5 block text-[11px] leading-4 text-neutral-500">{item.hint}</span>}
      </span>
      {item.comingSoon ? (
        <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-1 text-[10px] font-semibold text-neutral-500">
          {comingSoonLabel}
        </span>
      ) : item.disabled ? null : (
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
      )}
    </>
  );

  if (item.href && !item.comingSoon && !item.disabled) {
    return (
      <Link href={item.href} className="flex min-h-[60px] items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50 active:bg-neutral-100">
        {content}
      </Link>
    );
  }

  return (
    <div aria-disabled="true" className="flex min-h-[60px] items-center gap-3 px-4 py-3 opacity-65">
      {content}
    </div>
  );
}

export function DoctorProfileOverview({
  name,
  slug,
  photoUrl,
  specialty,
  degrees,
  experienceYears,
  status,
  hidden,
  registrationUnverified,
  views,
  chambers,
  completeness,
}: Props) {
  const t = useT('doctorPortal');
  const [shareState, setShareState] = useState<'copied' | 'failed' | null>(null);
  const [sharing, setSharing] = useState(false);

  const publicVisible = status === 'verified' && !hidden;

  const statusLabel = status === 'verified'
    ? registrationUnverified ? t('profile.registrationReview') : t('profile.verified')
    : status === 'pending'
      ? t('profile.pending')
      : status === 'rejected'
        ? t('profile.rejected')
        : t('profile.suspended');

  const shareProfile = async () => {
    if (!publicVisible || sharing) return;
    setSharing(true);
    setShareState(null);
    const url = window.location.origin + '/doctors/' + encodeURIComponent(slug);

    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(url);
      setShareState('copied');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
        await navigator.clipboard.writeText(url);
        setShareState('copied');
      } catch {
        setShareState('failed');
      }
    } finally {
      setSharing(false);
    }
  };

  const tools: ToolItem[] = [
    { label: t('profile.notifications'), href: '/doctor/notifications', Icon: Bell },
    { label: t('profile.manageChambers'), href: '/doctor/chambers', Icon: MapPin },
    {
      label: t('profile.reviews'),
      href: '/doctors/' + encodeURIComponent(slug),
      href: publicVisible ? '/doctors/' + encodeURIComponent(slug) : undefined,
      hint: publicVisible ? t('profile.reviewsHint') : t('profile.publicUnavailable'),
      disabled: !publicVisible,
      Icon: Star,
    },
    { label: t('profile.community'), Icon: MessageCircle, comingSoon: true },
    { label: t('profile.insights'), Icon: BarChart3, comingSoon: true },
    { label: t('profile.settings'), Icon: Settings, comingSoon: true },
    { label: t('profile.help'), Icon: CircleHelp, comingSoon: true },
  ];

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-4">
      <section className="rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center gap-4">
          <UserAvatar src={photoUrl} name={name} className="h-[76px] w-[76px] text-[26px]" />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-[18px] font-bold text-neutral-900">{name}</h2>
            {specialty && <p className="mt-0.5 truncate text-[13px] font-medium text-neutral-600">{specialty}</p>}
            {degrees.length > 0 && <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-neutral-500">{degrees.join(', ')}</p>}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className={'rounded-full px-3 py-1 text-[11px] font-semibold ' + STATUS_STYLE[status]}>
            {statusLabel}
          </span>
          {hidden && (
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-semibold text-neutral-700">
              {t('profile.hidden')}
            </span>
          )}
        </div>

        {experienceYears > 0 && (
          <p className="mt-3 text-[12px] text-neutral-600">{t('profile.experience', { years: experienceYears })}</p>
        )}

        <div className="mt-4">
          <p className="text-[12px] font-semibold text-neutral-700">{t('profile.completeness', { percent: completeness })}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-600" style={{ width: completeness + '%' }} />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-neutral-50 p-3">
            <p className="text-[20px] font-bold tabular-nums text-neutral-900">{views}</p>
            <p className="text-[11px] text-neutral-500">{t('profile.views')}</p>
          </div>
          <div className="rounded-xl bg-neutral-50 p-3">
            <p className="text-[20px] font-bold tabular-nums text-neutral-900">{chambers}</p>
            <p className="text-[11px] text-neutral-500">{t('profile.chambers')}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href="/doctor/profile/edit"
            className="flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-3 text-center text-[13px] font-semibold text-white active:bg-brand-700"
          >
            {t('profile.edit')}
          </Link>
          <button
            type="button"
            onClick={() => void shareProfile()}
            disabled={!publicVisible || sharing}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-[13px] font-semibold text-neutral-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Share2 className="h-4 w-4" aria-hidden />
            {sharing ? '…' : t('profile.share')}
          </button>
        </div>

        {publicVisible ? (
          <Link
            href={'/doctors/' + encodeURIComponent(slug)}
            className="mt-2 flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[13px] font-semibold text-brand-700"
          >
            {t('profile.viewPublic')}
          </Link>
        ) : (
          <p className="mt-3 text-[11px] leading-5 text-neutral-500">{t('profile.publicUnavailable')}</p>
        )}

        {shareState === 'copied' && <p role="status" className="mt-2 text-center text-[12px] text-life-700">{t('profile.shareCopied')}</p>}
        {shareState === 'failed' && <p role="alert" className="mt-2 text-center text-[12px] text-emergency-700">{t('profile.shareFailed')}</p>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div className="flex items-center gap-2 border-b border-neutral-100 px-4 py-3">
          <Stethoscope className="h-4 w-4 text-brand-600" aria-hidden />
          <h2 className="text-[14px] font-semibold text-neutral-800">{t('profile.tools')}</h2>
        </div>
        <div className="divide-y divide-neutral-100">
          {tools.map((item) => (
            <ToolRow
              key={item.label}
              item={item}
              comingSoonLabel={t('profile.comingSoon')}
            />
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <BackToUserModeButton />
      </div>
    </main>
  );
}
