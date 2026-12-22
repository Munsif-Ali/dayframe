export function ProjectBreakdownChart({
  data,
}: {
  data: Array<{
    project_id: string | null;
    project_name: string;
    color: string;
    focus_minutes: number;
  }>;
}) {
  const total = data.reduce((sum, item) => sum + item.focus_minutes, 0);

  if (data.length === 0 || total === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-text-secondary">
        No project focus time logged yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.round((item.focus_minutes / total) * 100);
        return (
          <div key={item.project_id ?? 'none'} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-text-primary">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color || '#4F46E5' }}
                />
                {item.project_name || 'No Project'}
              </span>
              <span className="font-mono tabular-nums text-text-secondary">
                {item.focus_minutes}m ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(2, pct)}%`,
                  backgroundColor: item.color || '#4F46E5',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
