import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { api, authed, createUser, useCleanDatabase } from './helpers.js';

useCleanDatabase();

describe('POST /api/auth/register', () => {
  it('creates a user, normalizes the email and returns a token without the password', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: '  Asha  ', email: '  Asha@Example.COM ', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const { rows } = await pool.query('SELECT password_hash FROM users WHERE email = $1', ['asha@example.com']);
    expect(rows[0].password_hash).not.toBe('Password123');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects a duplicate email regardless of case', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'Password123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates required fields', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toMatchObject({
      name: expect.any(String),
      email: 'Please enter a valid email address.',
      password: 'Password must be at least 8 characters.',
    });
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials (email is case-insensitive)', async () => {
    await createUser({ email: 'login@example.com', password: 'Password123' });
    const res = await api().post('/api/auth/login').send({ email: 'LOGIN@example.com', password: 'Password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('login@example.com');
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('rejects a wrong password and an unknown email with the same message', async () => {
    await createUser({ email: 'login@example.com', password: 'Password123' });
    const wrong = await api().post('/api/auth/login').send({ email: 'login@example.com', password: 'nope-nope' });
    const unknown = await api().post('/api/auth/login').send({ email: 'ghost@example.com', password: 'Password123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe('Incorrect email or password.');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('restores the session from a valid token', async () => {
    const user = await createUser({ name: 'Ravi' });
    const res = await authed(user.token).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, name: 'Ravi', email: user.email });
  });

  it('rejects missing and invalid tokens', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await authed('garbage.token.value').get('/api/auth/me')).status).toBe(401);
  });
});

describe('unauthenticated access', () => {
  it.each([
    ['get', '/api/readings'],
    ['get', '/api/readings/1'],
    ['post', '/api/readings'],
    ['patch', '/api/readings/1'],
    ['delete', '/api/readings/1'],
    ['get', '/api/reports?date=2026-01-01'],
  ] as const)('%s %s returns 401', async (method, url) => {
    const res = await api()[method](url);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
