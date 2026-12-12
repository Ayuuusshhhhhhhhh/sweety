import type { Stats } from '../lib/api';

const CARDS: { key: keyof Stats; label: string; unit: boolean }[] = [
  { key: 'highest', label: 'Highest', unit: true },
  { key: 'lowest', label: 'Lowest', unit: true },
  { key: 'average', label: 'Average', unit: true },
  { key: 'count', label: 'Readings', unit: false },
];

export function StatCards({ stats }: { stats: Stats }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, unit }) => {
        const value = stats[key];
        return (
          <div key={key} className="card p-4 sm:p-5">
            <dt className="text-sm font-medium text-slate-500">{label}</dt>
            <dd className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums text-slate-900 sm:text-3xl">
                {value === null ? '–' : key === 'average' ? Number(value).toFixed(1) : value}
              </span>
              {unit && <span className="text-sm text-slate-500">mg/dl</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
