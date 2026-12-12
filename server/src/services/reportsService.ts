import { query } from '../db/pool.js';
import { reportRanges, type DateRange } from '../utils/dates.js';
import { SLOT_ORDER_SQL } from '../utils/slots.js';
import { serializeReading } from './readingsService.js';

export interface ReportStats {
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
}

/** Aggregates are computed in PostgreSQL. AVG over zero rows is NULL, which we keep as null. */
async function stats(userId: number, range: DateRange): Promise<ReportStats> {
  const { rows } = await query<{ count: number; highest: number | null; lowest: number | null; average: string | null }>(
    `SELECT COUNT(*)::int                          AS count,
            MAX(glucose_value)                     AS highest,
            MIN(glucose_value)                     AS lowest,
            ROUND(AVG(glucose_value)::numeric, 1)  AS average
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, range.start, range.end],
  );
  const r = rows[0];
  return { count: r.count, highest: r.highest, lowest: r.lowest, average: r.average === null ? null : Number(r.average) };
}

/** Per-day aggregates used by the trend chart. Days without readings are omitted. */
async function trend(userId: number, range: DateRange) {
  const { rows } = await query<{ date: string; average: string; highest: number; lowest: number; count: number }>(
    `SELECT reading_date                          AS date,
            ROUND(AVG(glucose_value)::numeric, 1) AS average,
            MAX(glucose_value)                    AS highest,
            MIN(glucose_value)                    AS lowest,
            COUNT(*)::int                         AS count
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
      GROUP BY reading_date
      ORDER BY reading_date`,
    [userId, range.start, range.end],
  );
  return rows.map((r) => ({ ...r, average: Number(r.average) }));
}

async function readingsOn(userId: number, date: string) {
  const { rows } = await query(
    `SELECT id, reading_date, time_slot, glucose_value, created_at, updated_at
       FROM readings WHERE user_id = $1 AND reading_date = $2
      ORDER BY ${SLOT_ORDER_SQL}`,
    [userId, date],
  );
  return rows.map(serializeReading);
}

export async function getReports(userId: number, date: string) {
  const ranges = reportRanges(date);
  const [dailyStats, dailyReadings, mtdStats, mtdTrend, monthlyStats, monthlyTrend] = await Promise.all([
    stats(userId, ranges.daily),
    readingsOn(userId, date),
    stats(userId, ranges.monthToDate),
    trend(userId, ranges.monthToDate),
    stats(userId, ranges.monthly),
    trend(userId, ranges.monthly),
  ]);

  return {
    date,
    daily: { range: ranges.daily, stats: dailyStats, readings: dailyReadings },
    monthToDate: { range: ranges.monthToDate, stats: mtdStats, trend: mtdTrend },
    monthly: { range: ranges.monthly, stats: monthlyStats, trend: monthlyTrend },
  };
}
