import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { activeSession, appData, completed, local, readStorage, seedStorage } from './test/factories';

// Monday 30 Nov 2026, 15:00 local time.
const NOW = local(2026, 11, 30, 15, 0, 0);

function setup() {
  const user = userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
  render(<App />);
  return user;
}

const dialog = (name: string) => screen.getByRole('dialog', { name });
const alertDialog = (name: string) => screen.getByRole('alertdialog', { name });
const total = (key: string) => screen.getByTestId(`total-${key}`).textContent;

/** Choose a date ("yyyy-MM-dd") and/or time ("HH:mm") on a wheel picker. */
function pick(sheet: HTMLElement, label: 'Start' | 'End', value: { date?: string; time?: string }) {
  const toggle = within(sheet).getByRole('button', { name: new RegExp(`^${label} date and time`) });
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
  const choose = (wheel: string, option: string) => {
    const el = within(sheet)
      .getByRole('listbox', { name: `${label} ${wheel}` })
      .querySelector(`[data-value="${option}"]`);
    if (!el) throw new Error(`No "${option}" on the ${label} ${wheel} wheel`);
    fireEvent.click(el);
  };
  if (value.date) choose('date', value.date);
  if (value.time) {
    const [h = 0, m = 0] = value.time.split(':').map(Number);
    choose('hour', String(h % 12 || 12));
    choose('minute', String(m).padStart(2, '0'));
    choose('AM or PM', h < 12 ? 'AM' : 'PM');
  }
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AC Runtime Tracker', () => {
  it('shows the empty state and live clock on first launch', () => {
    setup();
    expect(screen.getByText('No AC usage recorded yet')).toBeInTheDocument();
    expect(screen.getByText('AC is Off')).toBeInTheDocument();
    expect(screen.getByLabelText('Current local date and time')).toHaveTextContent('30 Nov 2026');
    advance(5000);
    expect(screen.getByLabelText('Current local date and time')).toHaveTextContent('3:00:05 PM');
  });

  it('starts and stops a session', async () => {
    const user = setup();
    await user.click(screen.getAllByRole('button', { name: 'Start AC' })[0]!);
    await user.click(within(dialog('Start AC')).getByRole('button', { name: 'Start AC' }));

    expect(screen.getByText('AC is Running')).toBeInTheDocument();
    const stored = readStorage();
    expect(stored.activeSessionId).not.toBeNull();
    expect(stored.sessions[0]!.startTime).toBe(NOW.toISOString());

    advance(90 * 60_000);
    expect(screen.getByTestId('live-timer')).toHaveTextContent('01:30:00');

    await user.click(screen.getAllByRole('button', { name: 'Stop AC' })[0]!);
    await user.click(within(dialog('Stop AC')).getByRole('button', { name: 'Stop AC' }));

    expect(screen.getByText('AC is Off')).toBeInTheDocument();
    expect(total('allTimeMs')).toBe('1 hr 30 mins');
    expect(total('todayMs')).toBe('1 hr 30 mins');
    const list = screen.getByRole('list', { name: /completed sessions/i });
    expect(within(list).getByText('Live')).toBeInTheDocument();
    expect(readStorage().activeSessionId).toBeNull();
    expect(readStorage().sessions[0]!.durationMs).toBe(90 * 60_000);
  });

  it('prevents stopping at a time before the session started', async () => {
    const s = activeSession(local(2026, 11, 30, 14, 0));
    seedStorage(appData([s], s.id));
    const user = setup();

    await user.click(screen.getAllByRole('button', { name: 'Stop AC' })[0]!);
    const sheet = dialog('Stop AC');
    pick(sheet, 'End', { time: '13:30' });
    expect(within(sheet).getByText('End time must be after start time.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Stop AC' }));
    expect(screen.getByText('AC is Running')).toBeInTheDocument();
  });

  it('auto-stops a scheduled session while the app is open', async () => {
    const user = setup();
    await user.click(screen.getAllByRole('button', { name: 'Start AC' })[0]!);
    const sheet = dialog('Start AC');
    await user.click(within(sheet).getByText('Set a stop timer'));
    await user.click(within(sheet).getByRole('button', { name: '30 min' }));
    expect(within(sheet).getByTestId('scheduled-preview')).toHaveTextContent('30 Nov 2026, 3:30 PM');
    await user.click(within(sheet).getByRole('button', { name: 'Start Timer' }));

    expect(screen.getByTestId('scheduled-stop')).toHaveTextContent('30 Nov 2026, 3:30 PM');
    expect(readStorage().sessions[0]!.scheduledEndTime).toBe(local(2026, 11, 30, 15, 30).toISOString());

    advance(30 * 60_000 + 1000);

    expect(screen.getByText('AC is Off')).toBeInTheDocument();
    expect(total('allTimeMs')).toBe('0 hrs 30 mins');
    const list = screen.getByRole('list', { name: /completed sessions/i });
    expect(within(list).getByText('Scheduled')).toBeInTheDocument();
    expect(readStorage().sessions[0]!.durationMs).toBe(30 * 60_000);
  });

  it('finalizes a scheduled session at scheduledEndTime when reopened after it passed', () => {
    const s = activeSession(local(2026, 11, 30, 10, 0), local(2026, 11, 30, 12, 0));
    seedStorage(appData([s], s.id));
    setup(); // "reopened" at 15:00, three hours after the scheduled stop

    expect(screen.getByText('AC is Off')).toBeInTheDocument();
    expect(total('allTimeMs')).toBe('2 hrs 0 mins');
    const stored = readStorage();
    expect(stored.activeSessionId).toBeNull();
    expect(stored.sessions[0]!.endTime).toBe(local(2026, 11, 30, 12, 0).toISOString());
    expect(stored.sessions[0]!.entryType).toBe('scheduled');
    expect(screen.getByRole('status')).toHaveTextContent(/ended at 30 Nov 2026, 12:00 PM while the app was closed/);
  });

  it('restores an active timer after a refresh', () => {
    const s = activeSession(local(2026, 11, 30, 13, 57, 57));
    seedStorage(appData([s], s.id));
    setup();
    expect(screen.getByText('AC is Running')).toBeInTheDocument();
    expect(screen.getByTestId('live-timer')).toHaveTextContent('01:02:03');
    advance(2000);
    expect(screen.getByTestId('live-timer')).toHaveTextContent('01:02:05');
  });

  it('adds a manual entry that crosses midnight', async () => {
    const user = setup();
    await user.click(screen.getAllByRole('button', { name: 'Add Manual Entry' })[0]!);
    const sheet = dialog('Add Manual Entry');
    pick(sheet, 'Start', { date: '2026-11-29' });
    pick(sheet, 'Start', { time: '23:00' });
    pick(sheet, 'End', { date: '2026-11-30' });
    pick(sheet, 'End', { time: '01:30' });
    await user.type(within(sheet).getByLabelText('Optional note'), 'Bedroom overnight');
    expect(within(sheet).getByTestId('duration-preview')).toHaveTextContent('2 hrs 30 mins');
    await user.click(within(sheet).getByRole('button', { name: 'Save Entry' }));

    expect(total('allTimeMs')).toBe('2 hrs 30 mins');
    expect(total('todayMs')).toBe('1 hr 30 mins');
    expect(screen.getByText('Bedroom overnight')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Entry saved.');
  });

  it('rejects a manual entry whose end time is before its start time', async () => {
    const user = setup();
    await user.click(screen.getAllByRole('button', { name: 'Add Manual Entry' })[0]!);
    const sheet = dialog('Add Manual Entry');
    pick(sheet, 'Start', { time: '14:00' });
    pick(sheet, 'End', { time: '12:00' });
    expect(within(sheet).getByText('End time must be after start time.')).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Save Entry' })).toBeDisabled();
  });

  it('edits a completed entry and recalculates totals', async () => {
    seedStorage(appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0), 'manual')]));
    const user = setup();
    expect(total('todayMs')).toBe('1 hr 0 mins');

    await user.click(screen.getByRole('button', { name: 'Edit session on 30 Nov 2026' }));
    const sheet = dialog('Edit Entry');
    pick(sheet, 'End', { time: '11:15' });
    await user.click(within(sheet).getByRole('button', { name: 'Save Entry' }));

    expect(total('todayMs')).toBe('3 hrs 15 mins');
    expect(total('allTimeMs')).toBe('3 hrs 15 mins');
    expect(readStorage().sessions).toHaveLength(1);
    expect(readStorage().sessions[0]!.durationMs).toBe(3.25 * 3_600_000);
  });

  it('asks for confirmation before deleting an entry', async () => {
    seedStorage(appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 10, 0))]));
    const user = setup();

    await user.click(screen.getByRole('button', { name: 'Delete session on 30 Nov 2026' }));
    await user.click(within(alertDialog('Delete this entry?')).getByRole('button', { name: 'Cancel' }));
    expect(total('allTimeMs')).toBe('2 hrs 0 mins');

    await user.click(screen.getByRole('button', { name: 'Delete session on 30 Nov 2026' }));
    await user.click(within(alertDialog('Delete this entry?')).getByRole('button', { name: 'Delete' }));

    expect(total('allTimeMs')).toBe('0 hrs 0 mins');
    expect(screen.getByText('No AC usage recorded yet')).toBeInTheDocument();
    expect(readStorage().sessions).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(total('allTimeMs')).toBe('2 hrs 0 mins');
  });

  it('warns about overlapping sessions and lets the user cancel or save anyway', async () => {
    seedStorage(appData([completed(local(2026, 11, 30, 10, 0), local(2026, 11, 30, 12, 0))]));
    const user = setup();

    const fill = () => {
      const sheet = dialog('Add Manual Entry');
      pick(sheet, 'Start', { date: '2026-11-30' });
      pick(sheet, 'Start', { time: '11:00' });
      pick(sheet, 'End', { date: '2026-11-30' });
      pick(sheet, 'End', { time: '13:00' });
      return sheet;
    };

    await user.click(screen.getByRole('button', { name: 'Add Manual Entry' }));
    await user.click(within(fill()).getByRole('button', { name: 'Save Entry' }));
    await user.click(within(alertDialog('This session overlaps another')).getByRole('button', { name: 'Go Back' }));
    expect(readStorage().sessions).toHaveLength(1);

    await user.click(within(dialog('Add Manual Entry')).getByRole('button', { name: 'Save Entry' }));
    await user.click(within(alertDialog('This session overlaps another')).getByRole('button', { name: 'Save Anyway' }));
    expect(readStorage().sessions).toHaveLength(2);
    expect(total('allTimeMs')).toBe('4 hrs 0 mins');
  });

  it('does not offer a second start while a session is running', () => {
    const s = activeSession(local(2026, 11, 30, 14, 0));
    seedStorage(appData([s], s.id));
    setup();
    expect(screen.queryByRole('button', { name: 'Start AC' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Stop AC' }).length).toBeGreaterThan(0);
  });

  it('rejects an invalid import file and leaves data unchanged', async () => {
    seedStorage(appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 10, 0))]));
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Settings and data' }));
    const file = new File(['{"schemaVersion": 1, "sessions": "oops"}'], 'backup.json', { type: 'application/json' });
    await act(async () => {
      fireEvent.change(screen.getByTestId('import-input'), { target: { files: [file] } });
    });
    expect(await within(dialog('Settings')).findByText(/can’t be imported/)).toBeInTheDocument();
    expect(readStorage().sessions).toHaveLength(1);
  });

  it('clears all data only after typing the confirmation phrase', async () => {
    seedStorage(appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 10, 0))]));
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Settings and data' }));
    await user.click(within(dialog('Settings')).getByRole('button', { name: 'Clear All Data' }));
    const confirm = alertDialog('Delete all data?');
    const button = within(confirm).getByRole('button', { name: 'Delete Everything' });
    expect(button).toBeDisabled();
    await user.type(within(confirm).getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(button);
    expect(readStorage().sessions).toHaveLength(0);
  });
});
