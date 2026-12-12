import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, type Reading, type ReadingInput } from '../lib/api';
import { localToday } from '../lib/dates';
import { SLOT_LABELS, TIME_SLOTS, type TimeSlot } from '../lib/slots';
import {
  validateGlucose,
  validateReading,
  type ReadingFormErrors,
  type ReadingFormValues,
} from '../lib/validation';

interface Props {
  /** Reading being edited; omit when adding. */
  reading?: Reading;
  defaultDate: string;
  /** Loads the user's readings for a date, used to show occupied slots. */
  loadDayReadings: (date: string) => Promise<Reading[]>;
  onSubmit: (input: ReadingInput) => Promise<void>;
  onCancel: () => void;
}

export function ReadingForm({ reading, defaultDate, loadDayReadings, onSubmit, onCancel }: Props) {
  const today = localToday();
  const [values, setValues] = useState<ReadingFormValues>({
    reading_date: reading?.reading_date ?? defaultDate,
    time_slot: reading?.time_slot ?? '',
    glucose_value: reading ? String(reading.glucose_value) : '',
  });
  const [errors, setErrors] = useState<ReadingFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dayReadings, setDayReadings] = useState<Reading[]>([]);
  const [loadingDay, setLoadingDay] = useState(false);

  // Fetch which slots are already used on the chosen date.
  useEffect(() => {
    const date = values.reading_date;
    if (!date || date > today) {
      setDayReadings([]);
      return;
    }
    let cancelled = false;
    setLoadingDay(true);
    loadDayReadings(date)
      .then((rows) => !cancelled && setDayReadings(rows))
      .catch(() => !cancelled && setDayReadings([]))
      .finally(() => !cancelled && setLoadingDay(false));
    return () => {
      cancelled = true;
    };
  }, [values.reading_date, loadDayReadings, today]);

  const others = dayReadings.filter((r) => r.id !== reading?.id);
  const occupied = others.map((r) => r.time_slot);

  // Re-validate live once the user has tried to submit.
  useEffect(() => {
    if (submitted) setErrors((prev) => ({ ...validateReading(values, occupied, today), form: prev.form }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, dayReadings, submitted]);

  const set = <K extends keyof ReadingFormValues>(key: K, value: ReadingFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, form: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateReading(values, occupied, today);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit({
        reading_date: values.reading_date,
        time_slot: values.time_slot as TimeSlot,
        glucose_value: validateGlucose(values.glucose_value) as number,
      });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      const fields = apiErr?.fields ?? {};
      const message = apiErr?.message ?? 'Could not save the reading. Please try again.';
      // Show field errors inline; only show the banner for errors not tied to a field.
      setErrors({ ...fields, form: Object.keys(fields).length ? undefined : message });
      // Slot availability may have changed (e.g. a concurrent save); refresh it.
      loadDayReadings(values.reading_date).then(setDayReadings).catch(() => {});
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errors.form && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errors.form}
        </div>
      )}

      <div>
        <label htmlFor="reading_date" className="label">Date</label>
        <input
          id="reading_date"
          type="date"
          max={today}
          value={values.reading_date}
          onChange={(e) => set('reading_date', e.target.value)}
          aria-invalid={Boolean(errors.reading_date)}
          aria-describedby={errors.reading_date ? 'reading_date-error' : undefined}
          className={`input ${errors.reading_date ? 'input-error' : ''}`}
        />
        {errors.reading_date && <p id="reading_date-error" className="field-error">{errors.reading_date}</p>}
      </div>

      <fieldset aria-describedby={errors.time_slot ? 'time_slot-error' : undefined}>
        <legend className="label flex w-full items-center justify-between">
          <span>Time slot</span>
          <span className="text-xs font-normal text-slate-500">
            {loadingDay ? 'Checking slots…' : `${4 - occupied.length} of 4 available`}
          </span>
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TIME_SLOTS.map((slot) => {
            const taken = others.find((r) => r.time_slot === slot);
            const selected = values.time_slot === slot;
            return (
              <label
                key={slot}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-sm transition-colors ${
                  taken
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                    : selected
                      ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-600/15'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="time_slot"
                    value={slot}
                    checked={selected}
                    disabled={Boolean(taken)}
                    aria-label={SLOT_LABELS[slot]}
                    onChange={() => set('time_slot', slot)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  <span className="font-medium">{SLOT_LABELS[slot]}</span>
                </span>
                {taken ? (
                  <span className="text-xs">Taken · {taken.glucose_value} mg/dl</span>
                ) : (
                  <span className="text-xs text-emerald-700">Available</span>
                )}
              </label>
            );
          })}
        </div>
        {errors.time_slot && <p id="time_slot-error" className="field-error">{errors.time_slot}</p>}
      </fieldset>

      <div>
        <label htmlFor="glucose_value" className="label">Glucose value</label>
        <div className="relative">
          <input
            id="glucose_value"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 110"
            value={values.glucose_value}
            onChange={(e) => set('glucose_value', e.target.value)}
            aria-invalid={Boolean(errors.glucose_value)}
            aria-describedby={errors.glucose_value ? 'glucose_value-error' : 'glucose_value-hint'}
            className={`input pr-16 ${errors.glucose_value ? 'input-error' : ''}`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-slate-500">
            mg/dl
          </span>
        </div>
        {errors.glucose_value ? (
          <p id="glucose_value-error" className="field-error">{errors.glucose_value}</p>
        ) : (
          <p id="glucose_value-hint" className="mt-1.5 text-xs text-slate-500">Whole number between 40 and 600.</p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : reading ? 'Save changes' : 'Add reading'}
        </button>
      </div>
    </form>
  );
}
