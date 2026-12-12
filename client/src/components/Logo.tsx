export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700" aria-hidden>
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="#fff">
          <path d="M16 5c-4 5.7-7 9.4-7 12.8a7 7 0 0 0 14 0C23 14.4 20 10.7 16 5z" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight text-slate-900">Sweety</span>
    </span>
  );
}
