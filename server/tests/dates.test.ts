import { describe, expect, it } from 'vitest';
import { isValidDate, reportRanges, todayInTimeZone } from '../src/utils/dates.js';

describe('date utilities', () => {
  it('computes the example ranges from the assignment', () => {
    expect(reportRanges('2026-10-15')).toEqual({
      daily: { start: '2026-10-15', end: '2026-10-15' },
      monthToDate: { start: '2026-10-01', end: '2026-10-15' },
      monthly: { start: '2026-09-01', end: '2026-09-30' },
    });
  });

  it('handles January and leap years', () => {
    expect(reportRanges('2027-01-31').monthly).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(reportRanges('2028-03-01').monthly).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(reportRanges('2100-03-01').monthly).toEqual({ start: '2100-02-01', end: '2100-02-28' });
    expect(reportRanges('2000-03-01').monthly).toEqual({ start: '2000-02-01', end: '2000-02-29' });
  });

  it('validates real calendar dates', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-04-31')).toBe(false);
    expect(isValidDate('2026-4-01')).toBe(false);
  });

  it('computes today in the configured time zone, not UTC', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan in India (UTC+5:30).
    const instant = new Date('2026-12-31T20:00:00Z');
    expect(todayInTimeZone('Asia/Kolkata', instant)).toBe('2027-01-01');
    expect(todayInTimeZone('America/New_York', instant)).toBe('2026-12-31');
  });
});
