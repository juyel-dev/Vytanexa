export default function Loading() {
  return (
    <div className="px-4 pt-3" aria-busy="true">
      <div className="h-12 animate-pulse rounded-lg bg-neutral-100" />
      <div className="mt-6 grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-[132px] animate-pulse rounded-lg bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
