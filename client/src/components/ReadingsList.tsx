import type { Reading } from '../lib/api';
import { formatLongDate } from '../lib/dates';

interface Props {
  readings: Reading[];
  onEdit: (reading: Reading) => void;
  onDelete: (reading: Reading) => void;
}

export function ReadingsList({ readings, onEdit, onDelete }: Props) {
  return (
    <ul className="divide-y divide-slate-100">
      {readings.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-slate-900">{formatLongDate(r.reading_date)}</p>
            <p className="text-sm text-slate-500">{r.slot_label}</p>
          </div>
          <p className="w-28 text-right tabular-nums">
            <span className="text-lg font-semibold text-slate-900">{r.glucose_value}</span>
            <span className="ml-1 text-sm text-slate-500">mg/dl</span>
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onEdit(r)}
              aria-label={`Edit ${r.slot_label} reading on ${formatLongDate(r.reading_date)}`}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-ghost text-rose-600 hover:bg-rose-50"
              onClick={() => onDelete(r)}
              aria-label={`Delete ${r.slot_label} reading on ${formatLongDate(r.reading_date)}`}
            >
              Delete
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
