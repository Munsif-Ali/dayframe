export function FocusTrendChart({
  data,
}: {
  data: Array<{ date: string; focus_minutes: number; completed_tasks: number }>;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-text-secondary">
        No focus activity recorded in this range.
      </div>
    );
  }

  const maxMinutes = Math.max(30, ...data.map((d) => d.focus_minutes));
  const width = 640;
  const height = 200;
  const padX = 24;
  const padY = 20;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;
  const barGap = Math.max(2, Math.floor(chartW / data.length * 0.2));
  const barW = Math.max(6, Math.floor(chartW / data.length) - barGap);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full min-w-[360px]"
        role="img"
        aria-label="Daily focus minutes bar chart"
      >
        {/* Baseline */}
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--border-default)"
          strokeWidth={1}
        />
        {data.map((d, i) => {
          const x = padX + i * (barW + barGap);
          const barH = Math.round((d.focus_minutes / maxMinutes) * chartH);
          const y = height - padY - barH;
          const showLabel = data.length <= 10 || i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0;
          return (
            <g key={d.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(2, barH)}
                rx={3}
                fill="var(--accent-primary)"
                opacity={d.focus_minutes > 0 ? 0.9 : 0.2}
              >
                <title>{`${d.date}: ${d.focus_minutes}m focus, ${d.completed_tasks} tasks`}</title>
              </rect>
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--text-secondary)"
                >
                  {d.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
