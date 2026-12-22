import type { LucideIcon } from 'lucide-react';

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-text-secondary">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-accent-primary" />}
      </div>
      <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-text-primary">
        {value}
      </div>
      {subtext && <p className="mt-1 text-xs text-text-secondary">{subtext}</p>}
    </div>
  );
}
