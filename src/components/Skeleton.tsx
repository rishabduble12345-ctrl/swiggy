// Placeholder blocks shown while something loads. Hidden from screen readers; the page announces loading in text.
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-black/10 ${className}`} />;
}

export function GroupSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading group order">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <span className="sr-only">Loading group order…</span>
    </div>
  );
}
