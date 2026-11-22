type EmptyStateProps = {
  title: string;
  message: string;
};

/** Placeholder shown when a list or section has nothing to display yet. */
export function EmptyState({ title, message }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
    </div>
  );
}
