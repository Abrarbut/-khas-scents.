export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center py-12">
      <span
        aria-hidden
        className="size-8 animate-spin rounded-full border-2 border-gold-600 border-r-transparent"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
