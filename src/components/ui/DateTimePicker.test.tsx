import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DateTimeFields } from './DateTimePicker';
import type { TimeFormat } from '../../types/session';
import { local } from '../../test/factories';

function Harness({ timeFormat, time = '15:00' }: { timeFormat: TimeFormat; time?: string }) {
  const [date, setDate] = useState('2026-11-30');
  const [value, setValue] = useState(time);
  return (
    <>
      <DateTimeFields
        label="Start"
        date={date}
        time={value}
        onDateChange={setDate}
        onTimeChange={setValue}
        timeFormat={timeFormat}
      />
      <output data-testid="value">{`${date} ${value}`}</output>
    </>
  );
}

const open = () => fireEvent.click(screen.getByRole('button', { name: /^Start date and time/ }));
const wheel = (name: string) => screen.getByRole('listbox', { name });
const selectedIn = (name: string) => wheel(name).querySelector('[aria-selected="true"]');

beforeEach(() => {
  vi.useFakeTimers({ now: local(2026, 11, 30, 15, 0, 0), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DateTimeFields wheel picker', () => {
  it('shows a summary and opens the wheels on tap', () => {
    render(<Harness timeFormat="12-hour" />);
    const toggle = screen.getByRole('button', { name: /^Start date and time/ });
    expect(toggle).toHaveTextContent('Mon, 30 Nov 2026 · 3:00 PM');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    open();
    expect(selectedIn('Start date')).toHaveTextContent('Today');
    expect(selectedIn('Start hour')).toHaveTextContent('3');
    expect(selectedIn('Start minute')).toHaveTextContent('00');
    expect(selectedIn('Start AM or PM')).toHaveTextContent('PM');
  });

  it('converts 12-hour selections to a 24-hour value', () => {
    render(<Harness timeFormat="12-hour" />);
    open();
    fireEvent.click(wheel('Start hour').querySelector('[data-value="12"]')!);
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-30 12:00');
    fireEvent.click(wheel('Start AM or PM').querySelector('[data-value="AM"]')!);
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-30 00:00');
    fireEvent.click(wheel('Start minute').querySelector('[data-value="45"]')!);
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-30 00:45');
  });

  it('uses a 24-hour wheel without AM/PM in 24-hour mode', () => {
    render(<Harness timeFormat="24-hour" time="22:05" />);
    open();
    expect(screen.queryByRole('listbox', { name: 'Start AM or PM' })).not.toBeInTheDocument();
    expect(selectedIn('Start hour')).toHaveTextContent('22');
    fireEvent.click(wheel('Start hour').querySelector('[data-value="07"]')!);
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-30 07:05');
  });

  it('moves with the arrow keys and stops at the latest allowed day', () => {
    render(<Harness timeFormat="12-hour" />);
    open();
    fireEvent.keyDown(wheel('Start date'), { key: 'ArrowDown' });
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-30 15:00');
    fireEvent.keyDown(wheel('Start date'), { key: 'ArrowUp' });
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-29 15:00');
    expect(selectedIn('Start date')).toHaveTextContent('Yesterday');
    fireEvent.keyDown(wheel('Start minute'), { key: 'ArrowDown' });
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-29 15:01');
  });
});
