import Link from 'next/link';
import { ArrowUpRight, Clock3, History } from 'lucide-react';

/**
 * Recent Activity — a compact, human-readable audit teaser.
 * Raw database entity identifiers are translated before they reach the UI.
 */
type Row = {
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
  admin_users: { name: string } | null;
};

const ACTION_LABEL: Record<string, string> = {
  create: 'তৈরি করেছেন',
  update: 'সংশোধন করেছেন',
  delete: 'মুছে ফেলেছেন',
  restore: 'পুনরুদ্ধার করেছেন',
  publish: 'প্রকাশ করেছেন',
  verify: 'যাচাই করেছেন',
  reject: 'প্রত্যাখ্যান করেছেন',
  suspend: 'স্থগিত করেছেন',
  moderate: 'মডারেশন করেছেন',
};

const ENTITY_LABEL: Record<string, string> = {
  doctor: 'ডাক্তারের প্রোফাইল',
  doctor_profile: 'ডাক্তারের প্রোফাইল',
  doctor_profile_revision: 'ডাক্তারের প্রোফাইল পরিবর্তন',
  doctor_claim: 'ডাক্তার দাবি',
  doctor_photo: 'ডাক্তারের ছবি',
  doctor_listing: 'ডাক্তার লিস্টিং',
  hospital: 'হাসপাতাল',
  review: 'রোগীর রিভিউ',
  question: 'রোগীর প্রশ্ন',
  answer: 'উত্তর',
  article: 'আর্টিকেল',
  admin_user: 'অ্যাডমিন অ্যাকাউন্ট',
  app_settings: 'অ্যাপ সেটিংস',
};

function formatEntityType(value: string) {
  const normalized = value.trim().toLowerCase();
  if (ENTITY_LABEL[normalized]) return ENTITY_LABEL[normalized];
  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'তারিখ পাওয়া যায়নি';
  return new Intl.DateTimeFormat('bn-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function RecentActivity({ activity }: { activity: Row[] }) {
  return (
    <section className="overflow-hidden rounded-[16px] border border-neutral-200/80 bg-white shadow-[0_2px_8px_rgba(24,39,58,0.025)]">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.12em] text-neutral-400">অডিট ট্রেইল</p>
          <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.025em] text-neutral-800">
            সাম্প্রতিক অ্যাডমিন কার্যকলাপ
          </h2>
        </div>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#F2F5F8] text-[#71839A]">
          <History size={17} strokeWidth={1.8} />
        </span>
      </header>

      {activity.length > 0 ? (
        <ul className="divide-y divide-neutral-100 px-5">
          {activity.map((row, index) => (
            <li key={`${row.created_at}-${row.entity_id ?? index}-${index}`} className="flex min-w-0 items-center gap-3 py-3.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F2F5F8] text-[10px] font-semibold text-[#687B94]">
                {(row.admin_users?.name ?? 'অ্যাডমিন').trim().charAt(0)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] leading-5 text-neutral-600">
                  <strong className="font-semibold text-neutral-800">{row.admin_users?.name ?? 'অ্যাডমিন'}</strong>
                  {' '}{ACTION_LABEL[row.action] ?? formatEntityType(row.action)}{' '}
                  <span className="font-medium text-neutral-700">{formatEntityType(row.entity_type)}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[9px] text-neutral-400">
                  <Clock3 size={11} aria-hidden="true" />
                  {formatDate(row.created_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-5 py-8 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[#F2F5F8] text-[#75869B]">
            <History size={18} />
          </span>
          <p className="mt-3 text-[12px] font-medium text-neutral-600">কোনো অ্যাক্টিভিটি নেই</p>
          <p className="mt-1 text-[10px] text-neutral-400">নতুন অ্যাডমিন কার্যকলাপ এখানে দেখা যাবে।</p>
        </div>
      )}

      <footer className="border-t border-neutral-100 px-5 py-3">
        <Link
          href="/audit-log"
          className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-brand-700 transition-colors hover:text-brand-800"
        >
          পুরো অডিট লগ দেখুন <ArrowUpRight size={13} />
        </Link>
      </footer>
    </section>
  );
}
