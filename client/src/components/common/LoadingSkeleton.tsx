export function LoadingSkeleton({
  variant = 'rows',
  count = 4,
}: {
  variant?: 'rows' | 'cards' | 'kpis';
  count?: number;
}) {
  if (variant === 'kpis') {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Loading metrics">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-surface p-4">
            <div className="h-3 w-24 rounded bg-subtle" />
            <div className="mt-3 h-6 w-16 rounded bg-subtle" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading items">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-surface p-4">
            <div className="h-4 w-2/3 rounded bg-subtle" />
            <div className="mt-2 h-3 w-full rounded bg-subtle" />
            <div className="mt-2 h-3 w-1/2 rounded bg-subtle" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading list">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex h-12 animate-pulse items-center gap-3 rounded-lg border border-border bg-surface px-4">
          <div className="h-4 w-4 rounded bg-subtle" />
          <div className="h-3.5 flex-1 rounded bg-subtle" />
          <div className="h-5 w-14 rounded bg-subtle" />
        </div>
      ))}
    </div>
  );
}
