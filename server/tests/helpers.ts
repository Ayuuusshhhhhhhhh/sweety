import request from 'supertest';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { todayInTimeZone } from '../src/utils/dates.js';

export const app = createApp();
export const api = () => request(app);
export const today = () => todayInTimeZone(config.timezone);

/** Call at the top of each test file to reset the test database between tests. */
export function useCleanDatabase() {
  beforeEach(async () => {
    await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
  });
  afterAll(async () => {
    await pool.end();
  });
}

let counter = 0;

export async function createUser(overrides: Partial<{ name: string; email: string; password: string }> = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'Password123',
    ...overrides,
  };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...body, token: res.body.data.token as string, id: res.body.data.user.id as number };
}

export function authed(token: string) {
  const agent = api();
  return {
    get: (url: string) => agent.get(url).set('Authorization', `Bearer ${token}`),
    post: (url: string, body?: object) => agent.post(url).set('Authorization', `Bearer ${token}`).send(body),
    patch: (url: string, body?: object) => agent.patch(url).set('Authorization', `Bearer ${token}`).send(body),
    delete: (url: string) => agent.delete(url).set('Authorization', `Bearer ${token}`),
  };
}

/** Inserts a reading directly, bypassing the future-date check (used to build report fixtures). */
export async function insertReading(userId: number, date: string, slot: string, value: number) {
  await pool.query(
    'INSERT INTO readings (user_id, reading_date, time_slot, glucose_value) VALUES ($1, $2, $3, $4)',
    [userId, date, slot, value],
  );
}
