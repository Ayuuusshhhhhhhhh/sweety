import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type Reading } from '../lib/api';
import { localToday } from '../lib/dates';
import { ReadingForm } from './ReadingForm';

const DATE = '2025-06-10';

function reading(overrides: Partial<Reading>): Reading {
  return {
    id: 1,
    reading_date: DATE,
    time_slot: 'morning_fasting',
    slot_label: 'Morning (fasting)',
    glucose_value: 100,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

function renderForm(props: Partial<React.ComponentProps<typeof ReadingForm>> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const loadDayReadings = vi.fn().mockResolvedValue([]);
  const utils = render(
    <ReadingForm
      defaultDate={DATE}
      loadDayReadings={loadDayReadings}
      onSubmit={onSubmit}
      onCancel={() => {}}
      {...props}
    />,
  );
  return { ...utils, onSubmit: (props.onSubmit as typeof onSubmit) ?? onSubmit, loadDayReadings };
}

const glucoseInput = () => screen.getByLabelText('Glucose value');
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Add reading' }));

describe('ReadingForm validation', () => {
  it('requires a glucose value', async () => {
    const { onSubmit } = renderForm();
    await userEvent.click(screen.getByLabelText('After lunch'));
    await submit();
    expect(await screen.findByText('Please enter a glucose value.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['120.5', '39', '601', 'abc', '-50'])('rejects %s', async (value) => {
    const { onSubmit } = renderForm();
    await userEvent.click(screen.getByLabelText('After lunch'));
    await userEvent.type(glucoseInput(), value);
    await submit();
    expect(await screen.findByText('Value must be a whole number between 40 and 600 mg/dl.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([40, 600])('accepts the boundary value %s and submits a number', async (value) => {
    const { onSubmit } = renderForm();
    await userEvent.click(screen.getByLabelText('After dinner'));
    await userEvent.type(glucoseInput(), String(value));
    await submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ reading_date: DATE, time_slot: 'after_dinner', glucose_value: value }),
    );
  });

  it('requires a time slot', async () => {
    const { onSubmit } = renderForm();
    await userEvent.type(glucoseInput(), '110');
    await submit();
    expect(await screen.findByText('Please choose a time slot.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a future date', async () => {
    const { onSubmit } = renderForm({ defaultDate: '2999-01-01' });
    await userEvent.click(screen.getByLabelText('After lunch'));
    await userEvent.type(glucoseInput(), '110');
    await submit();
    expect(await screen.findByText('Date cannot be in the future.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('marks occupied slots as taken and disables them', async () => {
    renderForm({
      loadDayReadings: vi.fn().mockResolvedValue([reading({ id: 7, time_slot: 'after_lunch', glucose_value: 150 })]),
    });
    expect(await screen.findByText('Taken · 150 mg/dl')).toBeInTheDocument();
    expect(screen.getByLabelText('After lunch')).toBeDisabled();
    expect(screen.getByLabelText('After dinner')).toBeEnabled();
    expect(screen.getByText('3 of 4 available')).toBeInTheDocument();
  });

  it('shows the daily limit when all four slots are used', async () => {
    const full = (['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'] as const).map((time_slot, i) =>
      reading({ id: i + 1, time_slot }),
    );
    const { onSubmit } = renderForm({ loadDayReadings: vi.fn().mockResolvedValue(full) });
    await screen.findByText('0 of 4 available');
    await userEvent.type(glucoseInput(), '110');
    await submit();
    expect(await screen.findByText('You can add only 4 readings per day.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('lets an edited reading keep its own slot', async () => {
    const existing = reading({ id: 5, time_slot: 'after_lunch', glucose_value: 140 });
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderForm({ reading: existing, onSubmit, loadDayReadings: vi.fn().mockResolvedValue([existing]) });

    await waitFor(() => expect(screen.getByLabelText('After lunch')).toBeEnabled());
    expect(screen.getByLabelText('After lunch')).toBeChecked();
    await userEvent.clear(glucoseInput());
    await userEvent.type(glucoseInput(), '145');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ reading_date: DATE, time_slot: 'after_lunch', glucose_value: 145 }),
    );
  });

  it('shows server field errors inline', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError(409, 'You already have an After lunch reading for this date.', {
        time_slot: 'You already have an After lunch reading for this date.',
      }),
    );
    renderForm({ onSubmit });
    await userEvent.click(screen.getByLabelText('After lunch'));
    await userEvent.type(glucoseInput(), '120');
    await submit();
    expect(await screen.findByText('You already have an After lunch reading for this date.')).toBeInTheDocument();
  });

  it('uses the local calendar date as the maximum', () => {
    renderForm();
    expect(screen.getByLabelText('Date')).toHaveAttribute('max', localToday());
  });
});
