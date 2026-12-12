import { z } from 'zod';
import { isValidDate } from '../utils/dates.js';
import { MESSAGES } from '../utils/errors.js';
import { TIME_SLOTS } from '../utils/slots.js';

const email = z
  .string({ required_error: 'Email is required.', invalid_type_error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .max(254, 'Email is too long.')
  .email('Please enter a valid email address.');

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.', invalid_type_error: 'Name is required.' })
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
  email,
  password: z
    .string({ required_error: 'Password is required.', invalid_type_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.'),
});

export const loginSchema = z.object({
  email,
  password: z
    .string({ required_error: 'Password is required.', invalid_type_error: 'Password is required.' })
    .min(1, 'Password is required.'),
});

const readingDate = z
  .string({ required_error: 'Date is required.', invalid_type_error: MESSAGES.invalidDate })
  .refine(isValidDate, MESSAGES.invalidDate);

const timeSlot = z.enum(TIME_SLOTS, {
  errorMap: () => ({ message: MESSAGES.invalidSlot }),
});

/**
 * Glucose must be a JSON integer in [40, 600]. Strings such as "120" are
 * rejected so that the API contract stays strict; the client sends numbers.
 */
const glucoseValue = z.unknown().superRefine((value, ctx) => {
  if (value === undefined || value === null || value === '') {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: MESSAGES.glucoseRequired });
    return;
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 40 || value > 600) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: MESSAGES.glucoseInvalid });
  }
}) as unknown as z.ZodType<number>;

export const createReadingSchema = z.object({
  reading_date: readingDate,
  time_slot: timeSlot,
  glucose_value: glucoseValue,
});

export const updateReadingSchema = z
  .object({
    reading_date: readingDate.optional(),
    time_slot: timeSlot.optional(),
    glucose_value: glucoseValue.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'Provide at least one field to update.',
  });

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listReadingsSchema = z
  .object({
    page: z.coerce.number().int().min(1, 'page must be at least 1.').default(1),
    limit: z.coerce.number().int().min(1).max(100, 'limit must be at most 100.').default(20),
    from: readingDate.optional(),
    to: readingDate.optional(),
    order: z.enum(['asc', 'desc']).default('asc'),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: '"from" must be on or before "to".', path: ['from'] });

export const reportQuerySchema = z.object({
  date: readingDate,
});

export type CreateReadingInput = z.infer<typeof createReadingSchema>;
export type UpdateReadingInput = z.infer<typeof updateReadingSchema>;
export type ListReadingsQuery = z.infer<typeof listReadingsSchema>;
