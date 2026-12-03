import { describe, expect, it } from 'vitest';
import {
  alarmName,
  deleteAllSummary,
  leadLabel,
  missedReminders,
  parseLocalDate,
  reminderIdFromAlarm,
  reminderInputError,
  reminderNotice,
  remindAtFor,
  Reminder,
  sortReminders,
} from '../../src';

const now = new Date(2026, 9, 31, 12, 0, 0); // 31 Oct 2026, noon, local time

function reminder(id: string, dueDate: string, leadDays: 0 | 1 | 3 | 7, status: Reminder['status'] = 'scheduled'): Reminder {
  return {
    id,
    title: `Reminder ${id}`,
    dueDate,
    leadDays,
    remindAt: remindAtFor(dueDate, leadDays)!.toISOString(),
    createdAt: now.toISOString(),
    status,
  };
}

describe('reminders (Spec 11)', () => {
  it('reads only real dates', () => {
    expect(parseLocalDate('2026-11-14')?.getDate()).toBe(14);
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate('14/11/2026')).toBeNull();
  });

  it('places the notification on the lead day at 9:00 local time', () => {
    const at = remindAtFor('2026-11-14', 3)!;
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours()]).toEqual([2026, 10, 11, 9]);
    expect(remindAtFor('2026-11-01', 7)!.getMonth()).toBe(9); // crosses into October
  });

  it('explains what cannot be saved', () => {
    expect(reminderInputError({ title: '', dueDate: '2026-11-14', leadDays: 1 }, now)).toMatch(/name/);
    expect(reminderInputError({ title: 'Trial', dueDate: '', leadDays: 1 }, now)).toBe('Choose a date.');
    expect(reminderInputError({ title: 'Trial', dueDate: '2026-10-30', leadDays: 0 }, now)).toMatch(/already passed/);
    expect(reminderInputError({ title: 'Trial', dueDate: '2026-11-02', leadDays: 7 }, now)).toMatch(/less notice/);
    expect(reminderInputError({ title: 'Trial', dueDate: '2026-11-14', leadDays: 3 }, now)).toBeNull();
  });

  it('sorts upcoming soonest first and finds reminders missed while the browser was closed', () => {
    const list = [
      reminder('late', '2026-12-01', 0),
      reminder('soon', '2026-11-05', 1),
      reminder('missed', '2026-10-30', 0),
      reminder('done', '2026-11-20', 0, 'done'),
    ];
    const { upcoming, past } = sortReminders(list, now);
    expect(upcoming.map((r) => r.id)).toEqual(['soon', 'late']);
    expect(past.map((r) => r.id).sort()).toEqual(['done', 'missed']);
    expect(missedReminders(list, now).map((r) => r.id)).toEqual(['missed']);
    expect(Reminder.safeParse(list[0]).success).toBe(true);
  });

  it('names alarms, and writes notices from what the user entered only', () => {
    expect(reminderIdFromAlarm(alarmName('abc'))).toBe('abc');
    expect(reminderIdFromAlarm('something-else')).toBeNull();
    const notice = reminderNotice({ title: 'Streamly trial ends', dueDate: '2026-11-14', leadDays: 1, note: 'Cancel in Account.' });
    expect(notice.title).toBe('Specter reminder: Streamly trial ends');
    expect(notice.message).toMatch(/^1 day to go: .+\. Cancel in Account\.$/);
    expect(leadLabel(0)).toBe('On the day');
    expect(leadLabel(3)).toBe('3 days before');
  });

  it('counts reminders in the Delete all confirm', () => {
    expect(deleteAllSummary({ agreements: 2, versions: 2, consents: 1, reminders: 3 })).toBe(
      'Delete all 2 saved agreements, 1 consent record and 3 reminders?',
    );
  });
});
