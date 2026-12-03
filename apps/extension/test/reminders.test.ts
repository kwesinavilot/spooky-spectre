import { beforeEach, describe, expect, it } from 'vitest';
import { counts, deleteAll, exportAll } from '../src/graveyard';
import {
  addReminder,
  completeReminder,
  deleteReminder,
  handleReminderAlarm,
  listReminders,
  syncReminders,
} from '../src/reminders';
import { remindersFromHash } from '../src/nav';

const NOW = new Date(2026, 9, 31, 12, 0, 0);

describe('reminders storage (Spec 11)', () => {
  beforeEach(async () => {
    await deleteAll();
  });

  it('refuses a missing name or a time that has passed, and saves a valid reminder at 9:00 local', async () => {
    expect(await addReminder({ title: ' ', dueDate: '2026-11-20', leadDays: 1 }, NOW)).toMatchObject({ ok: false });
    expect(await addReminder({ title: 'Trial', dueDate: '2026-10-31', leadDays: 0 }, NOW)).toMatchObject({ ok: false });

    const result = await addReminder({ title: ' Streamly trial ends ', dueDate: '2026-11-20', leadDays: 3, note: ' Cancel first ' }, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reminder).toMatchObject({ title: 'Streamly trial ends', note: 'Cancel first', status: 'scheduled' });
    const at = new Date(result.reminder.remindAt);
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours()]).toEqual([2026, 10, 17, 9]);
    expect(await listReminders()).toHaveLength(1);
    expect((await counts()).reminders).toBe(1);
    expect((await exportAll(NOW)).reminders).toHaveLength(1);
  });

  it('notifies once when the alarm fires, ignores other alarms, and catches up missed ones at start', async () => {
    const a = await addReminder({ title: 'A', dueDate: '2026-11-02', leadDays: 0 }, NOW);
    const b = await addReminder({ title: 'B', dueDate: '2026-11-03', leadDays: 0 }, NOW);
    if (!a.ok || !b.ok) throw new Error('setup');

    expect(await handleReminderAlarm('something-else')).toBe(false);
    expect(await handleReminderAlarm(`reminder:${a.reminder.id}`)).toBe(true);
    let list = await listReminders();
    expect(list.find((r) => r.id === a.reminder.id)?.status).toBe('notified');

    await syncReminders(new Date(2026, 10, 4, 8, 0, 0));
    list = await listReminders();
    expect(list.find((r) => r.id === b.reminder.id)?.status).toBe('notified');
  });

  it('marks done, deletes, and is emptied by Delete all', async () => {
    const a = await addReminder({ title: 'A', dueDate: '2026-11-10', leadDays: 1 }, NOW);
    const b = await addReminder({ title: 'B', dueDate: '2026-11-11', leadDays: 1 }, NOW);
    if (!a.ok || !b.ok) throw new Error('setup');
    await completeReminder(a.reminder.id);
    expect((await listReminders()).find((r) => r.id === a.reminder.id)?.status).toBe('done');
    await deleteReminder(b.reminder.id);
    expect(await listReminders()).toHaveLength(1);
    await deleteAll();
    expect(await listReminders()).toEqual([]);
  });

  it('reads the Reminders address', () => {
    expect(remindersFromHash('#reminders')).toEqual({ agreementId: null });
    expect(remindersFromHash('#reminders&for=agr_1')).toEqual({ agreementId: 'agr_1' });
    expect(remindersFromHash('#agreement=agr_1')).toBeNull();
  });
});
