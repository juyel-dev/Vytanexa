import { BellRing } from 'lucide-react';
import { TornRibbon } from './TornRibbon';

const ROW =
  'flex min-h-[60px] items-center justify-center gap-x-2.5 px-[12%] py-3 text-[14px] font-medium leading-tight text-white';

function Lead() {
  return (
    <>
      <BellRing className="h-5 w-5 shrink-0" fill="currentColor" aria-hidden="true" />
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white" />
    </>
  );
}

/** Ribbon with the Install / Later actions. */
export function InstallRibbon({
  title,
  installLabel,
  laterLabel,
  onInstall,
  onLater,
}: {
  title: string;
  installLabel: string;
  laterLabel: string;
  onInstall: () => void;
  onLater: () => void;
}) {
  return (
    <TornRibbon className="min-h-[60px]">
      <div className={`${ROW} flex-wrap gap-y-1`}>
        <Lead />
        <span>{title}</span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            onClick={onInstall}
            className="h-8 bg-white px-3 text-[13px] font-semibold text-black active:bg-neutral-200"
          >
            {installLabel}
          </button>
          <button
            type="button"
            onClick={onLater}
            className="h-8 px-2 text-[13px] text-white/85 hover:text-white hover:underline"
          >
            {laterLabel}
          </button>
        </span>
      </div>
    </TornRibbon>
  );
}

/** Button-less ribbon shown for ~1.5 s after "Later". */
export function InstallConfirmRibbon({ text }: { text: string }) {
  return (
    <TornRibbon className="min-h-[60px]">
      <div className={ROW}>
        <Lead />
        <span>{text}</span>
      </div>
    </TornRibbon>
  );
}
