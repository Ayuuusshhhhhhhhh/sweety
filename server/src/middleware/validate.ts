import type { ZodError, ZodType } from 'zod';
import { AppError } from '../utils/errors.js';

export function toValidationError(error: ZodError): AppError {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    fields[key] ??= issue.message;
  }
  return new AppError(400, 'VALIDATION_ERROR', error.issues[0]?.message ?? 'Invalid request.', fields);
}

/** Parses input with a Zod schema, throwing a 400 AppError with per-field messages. */
export function parse<T>(schema: ZodType<T, any, any>, input: unknown): T {
  const result = schema.safeParse(input ?? {});
  if (!result.success) throw toValidationError(result.error);
  return result.data;
}
