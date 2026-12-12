import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Load server/.env when present. Variables already set in the environment win.
const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const isTest = process.env.NODE_ENV === 'test';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const databaseUrl = isTest
  ? required('TEST_DATABASE_URL', 'postgres://sweety:sweety@localhost:5432/sweety_test')
  : required('DATABASE_URL');

if (isTest && !/_test(\?.*)?$/.test(databaseUrl)) {
  // Guard against wiping development data: tests truncate tables.
  throw new Error('TEST_DATABASE_URL must point to a database whose name ends in "_test".');
}

export const config = {
  isTest,
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 4000),
  databaseUrl,
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret-not-for-production' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE ?? 'Asia/Kolkata',
};
