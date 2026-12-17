/**
 * Summary Cards — entity totals presented as quiet, secondary context.
 */
import Link from 'next/link';
import { ArrowUpRight, Building2, Stethoscope } from 'lucide-react';

type Totals = { doctors: number; hospitals: number };

export function SummaryCards({ totals }: { totals: Totals }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-[10px] font-semibold tracking-[0.12em] text-neutral-400">নেটওয়ার্কের পরিসর</p>
        <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.025em] text-neutral-800">
          এই মাসের সংক্ষিপ্ত চিত্র
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <article className="group rounded-[15px] border border-neutral-200/80 bg-white p-5 shadow-[0_2px_8px_rgba(24,39,58,0.025)] transition duration-200 hover:border-neutral-300 hover:shadow-[0_8px_22px_rgba(24,39,58,0.055)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-neutral-500">মোট ডাক্তার</p>
              <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.05em] text-neutral-900 tabular-nums">
                {totals.doctors.toLocaleString('bn-IN')}
              </p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EDF3FB] text-[#4B75AD]">
              <Stethoscope size={19} strokeWidth={1.8} />
            </span>
          </div>
          <Link href="/doctors" className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 transition-colors hover:text-brand-800">
            ডাক্তার তালিকা <ArrowUpRight size={14} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </article>

        <article className="group rounded-[15px] border border-neutral-200/80 bg-white p-5 shadow-[0_2px_8px_rgba(24,39,58,0.025)] transition duration-200 hover:border-neutral-300 hover:shadow-[0_8px_22px_rgba(24,39,58,0.055)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-neutral-500">মোট হাসপাতাল</p>
              <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.05em] text-neutral-900 tabular-nums">
                {totals.hospitals.toLocaleString('bn-IN')}
              </p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F0F3F7] text-[#687F9E]">
              <Building2 size={19} strokeWidth={1.8} />
            </span>
          </div>
          <Link href="/hospitals" className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 transition-colors hover:text-brand-800">
            হাসপাতাল তালিকা <ArrowUpRight size={14} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </article>
      </div>
    </section>
  );
}
