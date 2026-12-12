import { describe, expect, it } from 'vitest';
import { authed, createUser, insertReading, useCleanDatabase } from './helpers.js';

useCleanDatabase();

async function report(token: string, date: string) {
  const res = await authed(token).get(`/api/reports?date=${date}`);
  expect(res.status).toBe(200);
  return res.body.data;
}

describe('GET /api/reports', () => {
  it('computes daily, month-to-date and previous-month reports', async () => {
    const user = await createUser();
    // Selected date: 15 Oct 2026
    await insertReading(user.id, '2026-10-15', 'morning_fasting', 90);
    await insertReading(user.id, '2026-10-15', 'after_lunch', 151);
    await insertReading(user.id, '2026-10-01', 'after_dinner', 120); // MTD start boundary
    await insertReading(user.id, '2026-10-16', 'after_dinner', 500); // after selected date: excluded
    await insertReading(user.id, '2026-09-01', 'morning_fasting', 80); // previous month start
    await insertReading(user.id, '2026-09-30', 'after_breakfast', 200); // previous month end
    await insertReading(user.id, '2026-08-31', 'after_breakfast', 599); // two months back: excluded

    const data = await report(user.token, '2026-10-15');

    expect(data.daily.range).toEqual({ start: '2026-10-15', end: '2026-10-15' });
    expect(data.daily.stats).toEqual({ count: 2, highest: 151, lowest: 90, average: 120.5 });
    expect(data.daily.readings.map((r: any) => r.slot_label)).toEqual(['Morning (fasting)', 'After lunch']);

    expect(data.monthToDate.range).toEqual({ start: '2026-10-01', end: '2026-10-15' });
    expect(data.monthToDate.stats).toEqual({ count: 3, highest: 151, lowest: 90, average: 120.3 });
    expect(data.monthToDate.trend.map((t: any) => t.date)).toEqual(['2026-10-01', '2026-10-15']);

    expect(data.monthly.range).toEqual({ start: '2026-09-01', end: '2026-09-30' });
    expect(data.monthly.stats).toEqual({ count: 2, highest: 200, lowest: 80, average: 140 });
  });

  it('rounds the average to one decimal place', async () => {
    const user = await createUser();
    await insertReading(user.id, '2026-03-03', 'morning_fasting', 100);
    await insertReading(user.id, '2026-03-03', 'after_breakfast', 100);
    await insertReading(user.id, '2026-03-03', 'after_lunch', 101);
    const data = await report(user.token, '2026-03-03');
    expect(data.daily.stats.average).toBe(100.3);
  });

  it('returns null statistics for empty periods instead of zeros', async () => {
    const user = await createUser();
    const data = await report(user.token, '2026-10-15');
    for (const key of ['daily', 'monthToDate', 'monthly'] as const) {
      expect(data[key].stats).toEqual({ count: 0, highest: null, lowest: null, average: null });
    }
    expect(data.daily.readings).toEqual([]);
    expect(data.monthly.trend).toEqual([]);
  });

  it('uses December of the previous year for a January date', async () => {
    const user = await createUser();
    await insertReading(user.id, '2025-12-01', 'morning_fasting', 100);
    await insertReading(user.id, '2025-12-31', 'after_dinner', 140);
    await insertReading(user.id, '2026-01-01', 'after_lunch', 130);
    const data = await report(user.token, '2026-01-01');
    expect(data.monthToDate.range).toEqual({ start: '2026-01-01', end: '2026-01-01' });
    expect(data.monthToDate.stats.count).toBe(1);
    expect(data.monthly.range).toEqual({ start: '2025-12-01', end: '2025-12-31' });
    expect(data.monthly.stats).toEqual({ count: 2, highest: 140, lowest: 100, average: 120 });
  });

  it('includes 29 February in a leap year previous-month report', async () => {
    const user = await createUser();
    await insertReading(user.id, '2028-02-29', 'after_lunch', 180);
    await insertReading(user.id, '2028-03-01', 'after_lunch', 100);
    const data = await report(user.token, '2028-03-10');
    expect(data.monthly.range).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(data.monthly.stats.count).toBe(1);
    expect(data.monthly.stats.highest).toBe(180);

    const leapDay = await report(user.token, '2028-02-29');
    expect(leapDay.daily.stats.count).toBe(1);
    expect(leapDay.monthToDate.range).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });

  it('ends February on the 28th in a non-leap year', async () => {
    const user = await createUser();
    const data = await report(user.token, '2026-03-05');
    expect(data.monthly.range).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });

  it('rejects missing or invalid dates', async () => {
    const user = await createUser();
    expect((await authed(user.token).get('/api/reports')).status).toBe(400);
    expect((await authed(user.token).get('/api/reports?date=2026-02-30')).status).toBe(400);
  });

  it('only includes the authenticated user\'s readings', async () => {
    const alice = await createUser();
    const bob = await createUser();
    await insertReading(alice.id, '2026-10-15', 'after_lunch', 300);
    await insertReading(bob.id, '2026-10-15', 'after_lunch', 100);
    const data = await report(bob.token, '2026-10-15');
    expect(data.daily.stats).toEqual({ count: 1, highest: 100, lowest: 100, average: 100 });
  });
});
