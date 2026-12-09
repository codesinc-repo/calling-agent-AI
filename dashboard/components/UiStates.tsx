export function ApiError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="bg-brand-red-soft border border-brand-red rounded-card p-5 text-[#c02a2f]">
      <div className="font-bold display mb-1">Couldn't reach the backend</div>
      <div className="text-[14px]">{message}</div>
      <div className="text-[13px] mt-2 text-[#c02a2f]/80">
        Is the API running at <code>{process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}</code>?
        From <code>backend/</code>, run <code>npm run dev</code>.
      </div>
      <button
        onClick={onRetry}
        className="mt-3 bg-white border border-brand-red text-[#c02a2f] font-semibold rounded-[10px] px-4 py-2 text-sm"
      >
        Retry
      </button>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="bg-white border border-line rounded-card p-8 text-center">
      <div className="display text-lg font-bold mb-1">{title}</div>
      <div className="text-muted text-sm">{hint}</div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-[188px] rounded-[20px] bg-slate-100 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-[110px] rounded-card bg-slate-100 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
