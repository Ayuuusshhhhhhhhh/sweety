import { describe, expect, it } from 'vitest';
import { daysInMonth, formatDate, parseDate } from '../src/utils/dates.js';
import { authed, createUser, today, useCleanDatabase } from './helpers.js';

useCleanDatabase();

const DATE = '2025-06-10';

function tomorrow(): string {
  const { year, month, day } = parseDate(today())!;
  if (day < daysInMonth(year, month)) return formatDate(year, month, day + 1);
  return month === 12 ? formatDate(year + 1, 1, 1) : formatDate(year, month + 1, 1);
}

async function setup() {
  const user = await createUser();
  return { user, client: authed(user.token) };
}

describe('reading CRUD', () => {
  it('creates, views, edits and deletes a reading', async () => {
    const { client } = await setup();

    const created = await client.post('/api/readings', {
      reading_date: DATE,
      time_slot: 'after_lunch',
      glucose_value: 142,
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      reading_date: DATE,
      time_slot: 'after_lunch',
      slot_label: 'After lunch',
      glucose_value: 142,
    });
    const id = created.body.data.id;

    const fetched = await client.get(`/api/readings/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.reading_date).toBe(DATE);

    const edited = await client.patch(`/api/readings/${id}`, { glucose_value: 150, time_slot: 'after_dinner' });
    expect(edited.status).toBe(200);
    expect(edited.body.data).toMatchObject({ glucose_value: 150, time_slot: 'after_dinner' });

    const deleted = await client.delete(`/api/readings/${id}`);
    expect(deleted.status).toBe(204);
    expect((await client.get(`/api/readings/${id}`)).status).toBe(404);
  });

  it('returns today\'s date unchanged (no timezone shift)', async () => {
    const { client } = await setup();
    const res = await client.post('/api/readings', { reading_date: today(), time_slot: 'morning_fasting', glucose_value: 95 });
    expect(res.status).toBe(201);
    expect(res.body.data.reading_date).toBe(today());
  });

  it('lists readings in date and slot order with pagination', async () => {
    const { client } = await setup();
    const inputs = [
      ['2025-06-11', 'morning_fasting'],
      ['2025-06-10', 'after_dinner'],
      ['2025-06-10', 'morning_fasting'],
      ['2025-06-10', 'after_breakfast'],
    ];
    for (const [reading_date, time_slot] of inputs) {
      const r = await client.post('/api/readings', { reading_date, time_slot, glucose_value: 100 });
      expect(r.status).toBe(201);
    }

    const page1 = await client.get('/api/readings?page=1&limit=3');
    expect(page1.status).toBe(200);
    expect(page1.body.data.map((r: any) => `${r.reading_date} ${r.time_slot}`)).toEqual([
      '2025-06-10 morning_fasting',
      '2025-06-10 after_breakfast',
      '2025-06-10 after_dinner',
    ]);
    expect(page1.body.pagination).toEqual({ page: 1, limit: 3, total: 4, totalPages: 2 });

    const page2 = await client.get('/api/readings?page=2&limit=3');
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].reading_date).toBe('2025-06-11');

    const filtered = await client.get('/api/readings?from=2025-06-11&to=2025-06-11');
    expect(filtered.body.data).toHaveLength(1);

    expect((await client.get('/api/readings?limit=500')).status).toBe(400);
    expect((await client.get('/api/readings?page=0')).status).toBe(400);
  });
});

describe('glucose value validation', () => {
  const post = async (glucose_value: unknown) => {
    const { client } = await setup();
    const body: Record<string, unknown> = { reading_date: DATE, time_slot: 'morning_fasting' };
    if (glucose_value !== undefined) body.glucose_value = glucose_value;
    return client.post('/api/readings', body);
  };

  it('requires a value', async () => {
    for (const value of [undefined, null, '']) {
      const res = await post(value);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Please enter a glucose value.');
      expect(res.body.error.fields.glucose_value).toBe('Please enter a glucose value.');
    }
  });

  it.each([120.5, 39, 601, 0, -5, '120', 'abc'])('rejects %s', async (value) => {
    const res = await post(value);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Value must be a whole number between 40 and 600 mg/dl.');
  });

  it.each([40, 600])('accepts boundary value %s', async (value) => {
    const res = await post(value);
    expect(res.status).toBe(201);
    expect(res.body.data.glucose_value).toBe(value);
  });
});

describe('date and slot validation', () => {
  it('rejects an invalid time slot', async () => {
    const { client } = await setup();
    const res = await client.post('/api/readings', { reading_date: DATE, time_slot: 'midnight_snack', glucose_value: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.time_slot).toBe('Please choose a valid time slot.');
  });

  it('rejects future dates', async () => {
    const { client } = await setup();
    const res = await client.post('/api/readings', { reading_date: tomorrow(), time_slot: 'after_lunch', glucose_value: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Date cannot be in the future.');
  });

  it('rejects impossible calendar dates', async () => {
    const { client } = await setup();
    for (const reading_date of ['2025-02-29', '2025-13-01', '10/06/2025']) {
      const res = await client.post('/api/readings', { reading_date, time_slot: 'after_lunch', glucose_value: 100 });
      expect(res.status).toBe(400);
    }
  });

  it('rejects a duplicate slot with the slot name in the message', async () => {
    const { client } = await setup();
    await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 });
    const res = await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 120 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You already have an After lunch reading for this date.');
  });

  it('rejects a fifth reading on the same day', async () => {
    const { client } = await setup();
    for (const time_slot of ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      expect((await client.post('/api/readings', { reading_date: DATE, time_slot, glucose_value: 100 })).status).toBe(201);
    }
    const res = await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You can add only 4 readings per day.');
  });

  it('handles concurrent submissions for the same slot without a server error', async () => {
    const { client } = await setup();
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        client.post('/api/readings', { reading_date: DATE, time_slot: 'after_breakfast', glucose_value: 110 }),
      ),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    for (const r of results.filter((x) => x.status === 409)) {
      expect(r.body.error.message).toBe('You already have an After breakfast reading for this date.');
    }
  });
});

describe('editing', () => {
  it('allows saving a reading in its own slot without a duplicate conflict', async () => {
    const { client } = await setup();
    const created = await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 });
    const res = await client.patch(`/api/readings/${created.body.data.id}`, {
      reading_date: DATE,
      time_slot: 'after_lunch',
      glucose_value: 130,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.glucose_value).toBe(130);
  });

  it('allows editing a reading on a full day', async () => {
    const { client } = await setup();
    let lastId = 0;
    for (const time_slot of ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      lastId = (await client.post('/api/readings', { reading_date: DATE, time_slot, glucose_value: 100 })).body.data.id;
    }
    const res = await client.patch(`/api/readings/${lastId}`, { glucose_value: 222 });
    expect(res.status).toBe(200);
  });

  it('rejects moving a reading into an occupied slot', async () => {
    const { client } = await setup();
    await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_dinner', glucose_value: 100 });
    const other = await client.post('/api/readings', { reading_date: DATE, time_slot: 'morning_fasting', glucose_value: 90 });
    const res = await client.patch(`/api/readings/${other.body.data.id}`, { time_slot: 'after_dinner' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You already have an After dinner reading for this date.');
  });

  it('rejects moving a reading onto a full day and into the future', async () => {
    const { client } = await setup();
    for (const time_slot of ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      await client.post('/api/readings', { reading_date: DATE, time_slot, glucose_value: 100 });
    }
    const other = await client.post('/api/readings', { reading_date: '2025-06-01', time_slot: 'after_lunch', glucose_value: 90 });
    const full = await client.patch(`/api/readings/${other.body.data.id}`, { reading_date: DATE });
    expect(full.status).toBe(409);
    expect(full.body.error.message).toBe('You can add only 4 readings per day.');

    const future = await client.patch(`/api/readings/${other.body.data.id}`, { reading_date: tomorrow() });
    expect(future.status).toBe(400);
    expect(future.body.error.message).toBe('Date cannot be in the future.');
  });

  it('validates edited values and rejects empty updates', async () => {
    const { client } = await setup();
    const created = await client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 });
    const id = created.body.data.id;
    expect((await client.patch(`/api/readings/${id}`, { glucose_value: 99.9 })).status).toBe(400);
    expect((await client.patch(`/api/readings/${id}`, {})).status).toBe(400);
  });
});

describe('user isolation', () => {
  it('prevents users from reading, editing or deleting each other\'s readings', async () => {
    const owner = await setup();
    const intruder = await setup();
    const created = await owner.client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 });
    const id = created.body.data.id;

    expect((await intruder.client.get(`/api/readings/${id}`)).status).toBe(404);
    expect((await intruder.client.patch(`/api/readings/${id}`, { glucose_value: 300 })).status).toBe(404);
    expect((await intruder.client.delete(`/api/readings/${id}`)).status).toBe(404);
    expect((await intruder.client.get('/api/readings')).body.data).toEqual([]);

    // The same slot is free for a different user.
    expect(
      (await intruder.client.post('/api/readings', { reading_date: DATE, time_slot: 'after_lunch', glucose_value: 100 })).status,
    ).toBe(201);

    const stillThere = await owner.client.get(`/api/readings/${id}`);
    expect(stillThere.body.data.glucose_value).toBe(100);
  });

  it('ignores a user_id supplied in the request body', async () => {
    const owner = await setup();
    const intruder = await setup();
    const res = await intruder.client.post('/api/readings', {
      user_id: owner.user.id,
      reading_date: DATE,
      time_slot: 'after_lunch',
      glucose_value: 100,
    });
    expect(res.status).toBe(201);
    expect((await owner.client.get('/api/readings')).body.data).toEqual([]);
  });
});
