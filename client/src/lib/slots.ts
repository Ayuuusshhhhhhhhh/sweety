// Mirrors server/src/utils/slots.ts. Identifiers are stable; labels are for display.
export const TIME_SLOTS = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export const SLOT_LABELS: Record<TimeSlot, string> = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export const MAX_READINGS_PER_DAY = TIME_SLOTS.length;
