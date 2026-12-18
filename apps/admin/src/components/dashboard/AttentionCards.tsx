import Link from 'next/link';
import { ArrowUpRight, FileCheck, Image, ListChecks, MessageCircle, MessageSquare, ShieldCheck, UserRound, Users } from 'lucide-react';

type Pending = {
  doctorClaims: number | null;
  profileChanges: number | null;
  photos: number | null;
  listings: number | null;
  reviews: number | null;
  qa: number | null;
  answers: number | null;
  reports: number | null;
  leads: number | null;
};

const GROUPS = [
  {
    id: 'directory',
    title: 'ডাক্তার ও প্রোফাইল',
    icon: Users,
    items: [
      { key: 'doctorClaims', label: 'মালিকানা যাচাই', href: '/doctor-claims?status=pending', icon: UserRound },
      { key: 'profileChanges', label: 'প্রোফাইল পরিবর্তন', href: '/doctor-reviews?status=pending', icon: FileCheck },
      { key: 'photos', label: 'ছবি যাচাই', href: '/doctor-photos?status=pending', icon: Image },
      { key: 'listings', label: 'নতুন তালিকাভুক্তি', href: '/doctor-listings?status=pending', icon: ListChecks },
    ],
  },
  {
    id: 'moderation',
    title: 'কমিউনিটি মডারেশন',
    icon: ShieldCheck,
    items: [
      { key: 'reviews', label: 'রোগীর রিভিউ', href: '/moderation/reviews?status=pending', icon: MessageSquare },
      { key: 'qa', label: 'রোগীর প্রশ্ন', href: '/moderation/qa?status=pending', icon: MessageCircle },
      { key: 'answers', label: 'ডাক্তারের উত্তর', href: '/moderation/answers?status=pending', icon: FileCheck },
      { key: 'reports', label: 'তথ্য রিপোর্ট', href: '/moderation/reports?status=open', icon: ShieldCheck },
    ],
  },
  {
    id: 'enquiries',
    title: 'রোগীর অনুসন্ধান',
    icon: UserRound,
    items: [
      { key: 'leads', label: 'নতুন রোগীর অনুসন্ধান', href: '/leads?status=new', icon: MessageCircle },
    ],
  },
] as const;

export function AttentionCards({ pending }: { pending: Pending }) {
  const counts = Object.values(pending);
  const total = counts.every((count): count is number => count !== null)
    ? counts.reduce((sum, count) => sum + count, 0)
    : null;

  return (
    <section aria-labelledby="attention-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="attention-heading" className="text-admin-h2 text-neutral-900">আজকের কাজ</h2>
          <p className="mt-1 text-admin-small text-neutral-500">যে অনুরোধ ও কনটেন্টে সিদ্ধান্ত দরকার</p>
        </div>
        <span className="text-admin-small font-medium tabular-nums text-neutral-500">
          {total === null ? 'কিছু queue-এর গণনা পাওয়া যায়নি' : `মোট ${total.toLocaleString('bn-IN')} টি অপেক্ষমাণ`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const groupCounts = group.items.map((item) => pending[item.key]);
          const groupTotal = groupCounts.every((count): count is number => count !== null)
            ? groupCounts.reduce((sum, count) => sum + count, 0)
            : null;
          return (
            <article key={group.id} className="min-w-0 overflow-hidden rounded-xl border border-admin-border bg-white">
              <div className="flex items-center justify-between border-b border-admin-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg bg-neutral-50 text-neutral-600">
                    <GroupIcon size={17} strokeWidth={1.8} />
                  </span>
                  <h3 className="truncate text-admin-body font-semibold text-neutral-800">{group.title}</h3>
                </div>
                <span className="min-w-7 rounded-md bg-neutral-100 px-2 py-1 text-center text-admin-small font-semibold tabular-nums text-neutral-700">
                  {groupTotal === null ? '—' : groupTotal > 99 ? '99+' : groupTotal}
                </span>
              </div>
              <div className="divide-y divide-admin-border px-2 py-1">
                {group.items.map((item) => {
                  const ItemIcon = item.icon;
                  const count = pending[item.key];
                  return (
                    <Link key={item.key} href={item.href} className="group flex min-h-10 items-center gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600">
                      <ItemIcon size={15} strokeWidth={1.8} className="flex-shrink-0 text-neutral-400" />
                      <span className="min-w-0 flex-1 truncate text-admin-small font-medium text-neutral-700">{item.label}</span>
                      <b className="text-admin-small font-semibold tabular-nums text-neutral-800">{count === null ? <span className="text-[10px] font-normal text-neutral-400">পাওয়া যায়নি</span> : count.toLocaleString('bn-IN')}</b>
                      <ArrowUpRight size={13} className="flex-shrink-0 text-neutral-300 transition-colors group-hover:text-brand-600" />
                    </Link>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
      {total === 0 && (
        <p className="mt-3 rounded-lg border border-life-200 bg-life-50 px-4 py-3 text-admin-small font-medium text-life-800">
          সব যাচাই ও মডারেশন queue আপ টু ডেট।
        </p>
      )}
    </section>
  );
}
