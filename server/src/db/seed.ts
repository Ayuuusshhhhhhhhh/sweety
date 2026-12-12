import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { config } from '../config.js';
import { daysInMonth, formatDate, parseDate, todayInTimeZone } from '../utils/dates.js';
import { TIME_SLOTS, type TimeSlot } from '../utils/slots.js';
import { pool } from './pool.js';

export const DEMO_USER = { name: 'Demo User', email: 'demo@sweety.app', password: 'Demo@1234' };

// Synthetic values only. Typical ranges per slot, in mg/dl.
const SLOT_RANGES: Record<TimeSlot, [number, number]> = {
  morning_fasting: [80, 125],
  after_breakfast: [110, 175],
  after_lunch: [115, 185],
  after_dinner: [110, 180],
};

/** Small deterministic PRNG so re-running the seed produces the same data. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Every date from the 1st of the previous month through today. */
function seedDates(today: string): string[] {
  const { year, month, day } = parseDate(today)!;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth(prevYear, prevMonth); d++) dates.push(formatDate(prevYear, prevMonth, d));
  for (let d = 1; d <= day; d++) dates.push(formatDate(year, month, d));
  return dates;
}

export async function seed(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_USER.password, 12);
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [DEMO_USER.name, DEMO_USER.email, passwordHash],
  );
  const userId = rows[0].id;

  const dates: string[] = [];
  const slots: string[] = [];
  const values: number[] = [];

  for (const date of seedDates(todayInTimeZone(config.timezone))) {
    for (const slot of TIME_SLOTS) {
      const rand = mulberry32(hashString(`${date}|${slot}`));
      const skip = rand() < 0.15; // some readings are naturally missed
      const [min, max] = SLOT_RANGES[slot];
      const value = Math.round(min + rand() * (max - min));
      if (skip) continue;
      dates.push(date);
      slots.push(slot);
      values.push(value);
    }
  }

  // Upsert keeps the seed idempotent and never creates duplicate slot rows.
  const result = await pool.query(
    `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
     SELECT $1, d, s, v FROM unnest($2::date[], $3::text[], $4::int[]) AS t(d, s, v)
     ON CONFLICT (user_id, reading_date, time_slot)
     DO UPDATE SET glucose_value = EXCLUDED.glucose_value, updated_at = now()`,
    [userId, dates, slots, values],
  );

  console.log(`Seeded demo user ${DEMO_USER.email} with ${result.rowCount} readings.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  seed()
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
