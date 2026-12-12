/** Stable identifiers stored in the database, in the order they occur during a day. */
export const TIME_SLOTS = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export const SLOT_LABELS: Record<TimeSlot, string> = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export const MAX_READINGS_PER_DAY = TIME_SLOTS.length;

/** SQL expression that orders readings by slot within a day. */
export const SLOT_ORDER_SQL = `array_position(ARRAY['morning_fasting','after_breakfast','after_lunch','after_dinner']::text[], time_slot)`;
