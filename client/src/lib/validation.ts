import { localToday } from './dates';
import { MAX_READINGS_PER_DAY, SLOT_LABELS, type TimeSlot } from './slots';

// Messages match the server so users see the same wording either way.
export const MESSAGES = {
  glucoseRequired: 'Please enter a glucose value.',
  glucoseInvalid: 'Value must be a whole number between 40 and 600 mg/dl.',
  maxPerDay: 'You can add only 4 readings per day.',
  futureDate: 'Date cannot be in the future.',
  dateRequired: 'Please choose a date.',
  slotRequired: 'Please choose a time slot.',
  duplicateSlot: (slot: TimeSlot) => {
    const label = SLOT_LABELS[slot];
    return `You already have ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label} reading for this date.`;
  },
};

export interface ReadingFormValues {
  reading_date: string;
  time_slot: TimeSlot | '';
  glucose_value: string;
}

export type ReadingFormErrors = Partial<Record<keyof ReadingFormValues | 'form', string>>;

/** Returns the parsed integer, or an error message. */
export function validateGlucose(raw: string): number | string {
  const value = raw.trim();
  if (value === '') return MESSAGES.glucoseRequired;
  if (!/^\d+$/.test(value)) return MESSAGES.glucoseInvalid;
  const n = Number(value);
  if (n < 40 || n > 600) return MESSAGES.glucoseInvalid;
  return n;
}

/**
 * Client-side checks for fast feedback. `occupied` lists the slots already
 * used on the chosen date, excluding the reading being edited.
 */
export function validateReading(
  values: ReadingFormValues,
  occupied: TimeSlot[],
  today: string = localToday(),
): ReadingFormErrors {
  const errors: ReadingFormErrors = {};

  if (!values.reading_date) errors.reading_date = MESSAGES.dateRequired;
  else if (values.reading_date > today) errors.reading_date = MESSAGES.futureDate;
  else if (occupied.length >= MAX_READINGS_PER_DAY) errors.reading_date = MESSAGES.maxPerDay;

  if (!values.time_slot) errors.time_slot = MESSAGES.slotRequired;
  else if (!errors.reading_date && occupied.includes(values.time_slot)) {
    errors.time_slot = MESSAGES.duplicateSlot(values.time_slot);
  }

  const glucose = validateGlucose(values.glucose_value);
  if (typeof glucose === 'string') errors.glucose_value = glucose;

  return errors;
}
