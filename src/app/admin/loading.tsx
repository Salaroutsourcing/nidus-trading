export default function AdminLoading() {
  return (
    <div className="invoice-desk space-y-3 p-1" aria-busy="true" aria-live="polite">
      <div className="h-1 overflow-hidden rounded-full bg-black/5">
        <div className="admin-nav-progress h-full w-1/3 rounded-full bg-[var(--accent)]" />
      </div>
      <div className="admin-glass h-16 animate-pulse" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="admin-glass h-20 animate-pulse" />
        ))}
      </div>
      <div className="admin-glass h-48 animate-pulse" />
      <p className="text-center text-sm text-[var(--muted)]">Loading desk…</p>
    </div>
  );
}
