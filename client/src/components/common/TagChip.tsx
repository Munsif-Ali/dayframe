export function TagChip({
  name,
  onClick,
  onRemove,
}: {
  name: string;
  onClick?: () => void;
  onRemove?: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-text-secondary border border-border">
      {onClick ? (
        <button type="button" onClick={onClick} className="hover:text-text-primary">
          #{name}
        </button>
      ) : (
        <span>#{name}</span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove tag ${name}`}
          className="ml-0.5 rounded-full hover:text-accent-danger"
        >
          ×
        </button>
      )}
    </span>
  );
}
