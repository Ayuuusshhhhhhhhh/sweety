export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const MESSAGES = {
  glucoseRequired: 'Please enter a glucose value.',
  glucoseInvalid: 'Value must be a whole number between 40 and 600 mg/dl.',
  maxPerDay: 'You can add only 4 readings per day.',
  futureDate: 'Date cannot be in the future.',
  invalidDate: 'Please enter a valid date (YYYY-MM-DD).',
  invalidSlot: 'Please choose a valid time slot.',
  duplicateSlot: (slotLabel: string) =>
    `You already have ${/^[aeiou]/i.test(slotLabel) ? 'an' : 'a'} ${slotLabel} reading for this date.`,
};
