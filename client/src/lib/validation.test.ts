import { describe, expect, it } from 'vitest';
import { localToday } from './dates';
import { MESSAGES, validateGlucose, validateReading } from './validation';

describe('validateGlucose', () => {
  it.each([
    ['', MESSAGES.glucoseRequired],
    ['   ', MESSAGES.glucoseRequired],
    ['39', MESSAGES.glucoseInvalid],
    ['601', MESSAGES.glucoseInvalid],
    ['99.5', MESSAGES.glucoseInvalid],
    ['1e2', MESSAGES.glucoseInvalid],
  ])('%j -> error', (input, message) => {
    expect(validateGlucose(input)).toBe(message);
  });

  it('parses valid whole numbers including boundaries', () => {
    expect(validateGlucose('40')).toBe(40);
    expect(validateGlucose(' 600 ')).toBe(600);
  });
});

describe('validateReading', () => {
  const base = { reading_date: '2026-10-15', time_slot: 'after_lunch' as const, glucose_value: '120' };

  it('uses the slot name and correct article in duplicate messages', () => {
    expect(validateReading(base, ['after_lunch'], '2026-10-20').time_slot).toBe(
      'You already have an After lunch reading for this date.',
    );
    expect(validateReading({ ...base, time_slot: 'morning_fasting' }, ['morning_fasting'], '2026-10-20').time_slot).toBe(
      'You already have a Morning (fasting) reading for this date.',
    );
  });

  it('flags future dates relative to the supplied today', () => {
    expect(validateReading(base, [], '2026-10-14').reading_date).toBe(MESSAGES.futureDate);
    expect(validateReading(base, [], '2026-10-15')).toEqual({});
  });

  it('formats local today without UTC conversion', () => {
    // 23:30 local time must still be the same local calendar day.
    expect(localToday(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
    expect(localToday(new Date(2028, 1, 29, 0, 5))).toBe('2028-02-29');
  });
});
