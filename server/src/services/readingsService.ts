import { config } from '../config.js';
import { query } from '../db/pool.js';
import type { CreateReadingInput, ListReadingsQuery, UpdateReadingInput } from '../validation/schemas.js';
import { todayInTimeZone } from '../utils/dates.js';
import { AppError, MESSAGES } from '../utils/errors.js';
import { MAX_READINGS_PER_DAY, SLOT_LABELS, SLOT_ORDER_SQL, type TimeSlot } from '../utils/slots.js';

interface ReadingRow {
  id: number;
  reading_date: string;
  time_slot: TimeSlot;
  glucose_value: number;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id, reading_date, time_slot, glucose_value, created_at, updated_at';

export function serializeReading(row: ReadingRow) {
  return { ...row, slot_label: SLOT_LABELS[row.time_slot] };
}

function assertNotFuture(date: string): void {
  if (date > todayInTimeZone(config.timezone)) {
    throw new AppError(400, 'VALIDATION_ERROR', MESSAGES.futureDate, { reading_date: MESSAGES.futureDate });
  }
}

function maxPerDayError() {
  return new AppError(409, 'DAILY_LIMIT_REACHED', MESSAGES.maxPerDay, { reading_date: MESSAGES.maxPerDay });
}

function duplicateSlotError(slot: TimeSlot) {
  const message = MESSAGES.duplicateSlot(SLOT_LABELS[slot]);
  return new AppError(409, 'DUPLICATE_SLOT', message, { time_slot: message });
}

/**
 * Pre-checks give friendly messages in the common case. The database unique
 * constraint is still the final guard; see handleUniqueViolation.
 * `excludeId` lets an edit ignore the reading being edited.
 */
async function assertSlotAvailable(userId: number, date: string, slot: TimeSlot, excludeId: number | null) {
  const { rows } = await query<{ total: number; slot_taken: boolean }>(
    `SELECT COUNT(*)::int AS total, COALESCE(bool_or(time_slot = $3), false) AS slot_taken
       FROM readings
      WHERE user_id = $1 AND reading_date = $2 AND ($4::int IS NULL OR id <> $4)`,
    [userId, date, slot, excludeId],
  );
  const { total, slot_taken } = rows[0];
  if (total >= MAX_READINGS_PER_DAY) throw maxPerDayError();
  if (slot_taken) throw duplicateSlotError(slot);
}

/** Maps a unique violation (e.g. from a concurrent request) to the right user-facing error. */
async function handleUniqueViolation(err: unknown, userId: number, date: string, slot: TimeSlot): Promise<never> {
  if ((err as { code?: string }).code === '23505') {
    const { rows } = await query<{ total: number }>(
      'SELECT COUNT(*)::int AS total FROM readings WHERE user_id = $1 AND reading_date = $2',
      [userId, date],
    );
    throw rows[0].total >= MAX_READINGS_PER_DAY ? maxPerDayError() : duplicateSlotError(slot);
  }
  throw err;
}

export async function listReadings(userId: number, q: ListReadingsQuery) {
  const params: unknown[] = [userId, q.from ?? null, q.to ?? null];
  const where = `user_id = $1 AND ($2::date IS NULL OR reading_date >= $2) AND ($3::date IS NULL OR reading_date <= $3)`;
  const direction = q.order === 'desc' ? 'DESC' : 'ASC'; // whitelisted by schema

  const [countResult, rowsResult] = await Promise.all([
    query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM readings WHERE ${where}`, params),
    query<ReadingRow>(
      `SELECT ${COLUMNS} FROM readings WHERE ${where}
        ORDER BY reading_date ${direction}, ${SLOT_ORDER_SQL} ${direction}, id
        LIMIT $4 OFFSET $5`,
      [...params, q.limit, (q.page - 1) * q.limit],
    ),
  ]);

  const total = countResult.rows[0].total;
  return {
    data: rowsResult.rows.map(serializeReading),
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) },
  };
}

export async function getReading(userId: number, id: number) {
  // Filtering by user_id means other users' readings are indistinguishable from missing ones.
  const { rows } = await query<ReadingRow>(`SELECT ${COLUMNS} FROM readings WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Reading not found.');
  return serializeReading(rows[0]);
}

export async function createReading(userId: number, input: CreateReadingInput) {
  assertNotFuture(input.reading_date);
  await assertSlotAvailable(userId, input.reading_date, input.time_slot, null);
  try {
    const { rows } = await query<ReadingRow>(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [userId, input.reading_date, input.time_slot, input.glucose_value],
    );
    return serializeReading(rows[0]);
  } catch (err) {
    return handleUniqueViolation(err, userId, input.reading_date, input.time_slot);
  }
}

export async function updateReading(userId: number, id: number, input: UpdateReadingInput) {
  const existing = await getReading(userId, id);
  const next = {
    reading_date: input.reading_date ?? existing.reading_date,
    time_slot: input.time_slot ?? existing.time_slot,
    glucose_value: input.glucose_value ?? existing.glucose_value,
  };

  if (next.reading_date !== existing.reading_date) assertNotFuture(next.reading_date);
  if (next.reading_date !== existing.reading_date || next.time_slot !== existing.time_slot) {
    await assertSlotAvailable(userId, next.reading_date, next.time_slot, id);
  }

  try {
    const { rows } = await query<ReadingRow>(
      `UPDATE readings
          SET reading_date = $3, time_slot = $4, glucose_value = $5, updated_at = now()
        WHERE id = $1 AND user_id = $2
        RETURNING ${COLUMNS}`,
      [id, userId, next.reading_date, next.time_slot, next.glucose_value],
    );
    if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Reading not found.');
    return serializeReading(rows[0]);
  } catch (err) {
    return handleUniqueViolation(err, userId, next.reading_date, next.time_slot);
  }
}

export async function deleteReading(userId: number, id: number): Promise<void> {
  const { rowCount } = await query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Reading not found.');
}
