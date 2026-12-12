import type { TimeSlot } from './slots';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'sweety.token';

export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface Reading {
  id: number;
  reading_date: string;
  time_slot: TimeSlot;
  slot_label: string;
  glucose_value: number;
  created_at: string;
  updated_at: string;
}

export interface ReadingInput {
  reading_date: string;
  time_slot: TimeSlot;
  glucose_value: number;
}

export interface Stats {
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
}

export interface TrendPoint {
  date: string;
  average: number;
  highest: number;
  lowest: number;
  count: number;
}

export interface DateRange {
  start: string;
  end: string;
}

export interface Reports {
  date: string;
  daily: { range: DateRange; stats: Stats; readings: Reading[] };
  monthToDate: { range: DateRange; stats: Stats; trend: TrendPoint[] };
  monthly: { range: DateRange; stats: Stats; trend: TrendPoint[] };
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection and try again.');
  }

  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(res.status, json?.error?.message ?? 'Something went wrong. Please try again.', json?.error?.fields);
  }
  return json as T;
}

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ data: { user: User; token: string } }>('POST', '/auth/register', body).then((r) => r.data),
  login: (body: { email: string; password: string }) =>
    request<{ data: { user: User; token: string } }>('POST', '/auth/login', body).then((r) => r.data),
  me: () => request<{ data: { user: User } }>('GET', '/auth/me').then((r) => r.data.user),

  listReadings: (params: { page?: number; limit?: number; from?: string; to?: string; order?: 'asc' | 'desc' }) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) qs.set(key, String(value));
    }
    return request<Paginated<Reading>>('GET', `/readings?${qs}`);
  },
  createReading: (body: ReadingInput) => request<{ data: Reading }>('POST', '/readings', body).then((r) => r.data),
  updateReading: (id: number, body: Partial<ReadingInput>) =>
    request<{ data: Reading }>('PATCH', `/readings/${id}`, body).then((r) => r.data),
  deleteReading: (id: number) => request<void>('DELETE', `/readings/${id}`),

  reports: (date: string) =>
    request<{ data: Reports }>('GET', `/reports?date=${encodeURIComponent(date)}`).then((r) => r.data),
};
