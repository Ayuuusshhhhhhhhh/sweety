import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';


// Lower cost in tests only, to keep the suite fast.
const BCRYPT_ROUNDS = config.isTest ? 4 : 12;


// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

const PUBLIC_COLUMNS = 'id, name, email, created_at';

export async function registerUser(input: { name: string; email: string; password: string }) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const { rows } = await query<PublicUser>(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${PUBLIC_COLUMNS}`,
      [input.name, input.email, passwordHash],
    );
    const user = rows[0];
    return { user, token: signToken(user.id) };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
        email: 'An account with this email already exists.',
      });
    }
    throw err;
  }
}

export async function loginUser(input: { email: string; password: string }) {
  const { rows } = await query<PublicUser & { password_hash: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE email = $1`,
    [input.email],
  );
  const row = rows[0];
  const ok = await bcrypt.compare(input.password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  const { password_hash: _omit, ...user } = row;
  return { user, token: signToken(user.id) };
}

export async function getUserById(id: number): Promise<PublicUser> {
  const { rows } = await query<PublicUser>(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  if (!rows[0]) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid. Please sign in again.');
  return rows[0];
}
