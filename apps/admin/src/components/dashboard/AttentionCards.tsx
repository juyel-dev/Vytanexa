/**
 * Attention Cards — actionable queues only.
 * The cards remain compact at every count; one pending queue should not
 * become a quarter-width tile surrounded by empty columns.
 */
import Link from 'next/link';
import { ArrowUpRight, Flag, MessageCircle, Star, UserRoundPlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type Pending = { reviews: number; qa: number; reports: number; leads: number };

const CARDS: {
  key: keyof Pending;
  href: string;
  label: string;
  helper: string;
  icon: LucideIcon;
  tone: string;
  iconTone: string;
}[] = [
  {
    key: 'reviews',
    href: '/moderation/reviews?status=pending',
    label: 'রিভিউ অপেক্ষমাণ',
    helper: 'রোগীদের মতামত পর্যালোচনা করুন',
    icon: Star,
    tone: 'border-l-[#6C91C5]',
    iconTone: 'bg-[#EDF3FB] text-[#456FAD]',
  },
  {
    key: 'qa',
    href: '/moderation/qa?status=pending',
    label: 'প্রশ্ন অপেক্ষমাণ',
    helper: 'নতুন প্রশ্নের উত্তর যাচাই করুন',
    icon: MessageCircle,
    tone: 'border-l-[#7A91B0]',
    iconTone: 'bg-[#F0F3F7] text-[#627A9B]',
  },
  {
    key: 'reports',
    href: '/moderation/reports?status=open',
    label: 'তথ্য রিপোর্ট খোলা',
    helper: 'জমা পড়া রিপোর্ট পর্যালোচনা করুন',
    icon: Flag,
    tone: 'border-l-[#C78B78]',
    iconTone: 'bg-[#FAF1ED] text-[#AA6D59]',
  },
  {
    key: 'leads',
    href: '/leads?status=new',
    label: 'নতুন লিড',
    helper: 'নতুন যোগাযোগের অনুরোধ দেখুন',
    icon: UserRoundPlus,
    tone: 'border-l-[#6D9B8A]',
    iconTone: 'bg-[#EEF5F1] text-[#4D806D]',
  },
];

export function AttentionCards({ pending }: { pending: Pending }) {
  const visible = CARDS.filter((card) => pending[card.key] > 0);
  if (visible.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.12em] text-neutral-400">অপেক্ষমাণ কাজ</p>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.025em] text-neutral-800">
            আজ যা মনোযোগ দরকার
          </h2>
        </div>
        <span className="pb-0.5 text-[11px] text-neutral-400">
          {visible.length}টি কিউ
        </span>
      </div>

      <div className="flex flex-wrap items-stretch gap-3">
        {visible.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.key}
              href={card.href}
              className={`group flex min-h-[112px] w-full max-w-[380px] flex-1 items-center gap-4 rounded-[15px] border border-neutral-200/80 border-l-[3px] ${card.tone} bg-white px-4 py-4 shadow-[0_2px_8px_rgba(24,39,58,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-[0_8px_22px_rgba(24,39,58,0.065)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600`}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.iconTone}`}>
                <Icon size={18} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[27px] font-semibold leading-none tracking-[-0.045em] text-neutral-900">
                  {pending[card.key] > 99 ? '99+' : pending[card.key]}
                </span>
                <span className="mt-2 block text-[12px] font-semibold text-neutral-700">
                  {card.label}
                </span>
                <span className="mt-0.5 block text-[10px] text-neutral-400">
                  {card.helper}
                </span>
              </span>
              <ArrowUpRight className="shrink-0 text-neutral-300 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-600" size={17} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
