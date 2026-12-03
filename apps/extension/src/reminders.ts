import {
  alarmName,
  missedReminders,
  Reminder,
  reminderIdFromAlarm,
  reminderInputError,
  reminderNotice,
  remindAtFor,
  type ReminderLead,
} from '@specter/core';
import { db } from './db/database';

/**
 * Reminders (Spec 11). The user chooses the date; Specter schedules one chrome.alarms alarm per reminder
 * and shows one notification when it fires. The notification holds only what the user typed and the date.
 * Nothing is sent anywhere.
 */

const CHANGED = 'graveyard-changed';

function newId(): string {
  return `rem_${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36)}`;
}

function announce(): void {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return;
  try {
    Promise.resolve(chrome.runtime.sendMessage({ type: CHANGED })).catch(() => {});
  } catch {
    // No other extension page is open.
  }
}

function alarmsApi(): typeof chrome.alarms | null {
  return typeof chrome !== 'undefined' && chrome.alarms ? chrome.alarms : null;
}

async function schedule(r: Reminder): Promise<void> {
  const alarms = alarmsApi();
  if (alarms && r.status === 'scheduled') await alarms.create(alarmName(r.id), { when: new Date(r.remindAt).getTime() });
}

async function unschedule(id: string): Promise<void> {
  await alarmsApi()?.clear(alarmName(id));
}

export interface NewReminder {
  title: string;
  dueDate: string;
  leadDays: ReminderLead;
  agreementId?: string;
  note?: string;
}

export type AddResult = { ok: true; reminder: Reminder } | { ok: false; error: string };

/** Saves a reminder and schedules its alarm. Returns a plain reason when the input cannot be saved. */
export async function addReminder(input: NewReminder, now = new Date()): Promise<AddResult> {
  const error = reminderInputError(input, now);
  if (error) return { ok: false, error };
  const note = input.note?.trim();
  const reminder = Reminder.parse({
    id: newId(),
    title: input.title.trim(),
    dueDate: input.dueDate,
    leadDays: input.leadDays,
    remindAt: remindAtFor(input.dueDate, input.leadDays)!.toISOString(),
    ...(input.agreementId ? { agreementId: input.agreementId } : {}),
    ...(note ? { note: note.slice(0, 300) } : {}),
    createdAt: now.toISOString(),
    status: 'scheduled',
  });
  await db.reminders.put(reminder);
  await schedule(reminder);
  announce();
  return { ok: true, reminder };
}

export async function listReminders(): Promise<Reminder[]> {
  return (await db.reminders.toArray()) as Reminder[];
}

export async function remindersForAgreement(agreementId: string): Promise<Reminder[]> {
  return (await db.reminders.where('agreementId').equals(agreementId).toArray()).sort((a, b) =>
    a.remindAt.localeCompare(b.remindAt),
  );
}

export async function deleteReminder(id: string): Promise<void> {
  await db.reminders.delete(id);
  await unschedule(id);
  announce();
}

/** Marks a reminder done; its alarm is cleared if it has not fired. */
export async function completeReminder(id: string): Promise<void> {
  await db.reminders.update(id, { status: 'done' });
  await unschedule(id);
  announce();
}

/** Clears every reminder alarm. Used by Delete all. */
export async function clearReminderAlarms(ids: string[]): Promise<void> {
  await Promise.all(ids.map(unschedule));
}

/* ---------------------------------------------------------------- background */

async function notify(r: Reminder): Promise<void> {
  const { title, message } = reminderNotice(r);
  if (typeof chrome !== 'undefined' && chrome.notifications) {
    await chrome.notifications.create(alarmName(r.id), {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon/128.png'),
      title,
      message,
      priority: 1,
    });
  }
  await db.reminders.update(r.id, { status: 'notified' });
  announce();
}

/** An alarm fired. Shows the reminder's notification once. Returns true when it was a reminder. */
export async function handleReminderAlarm(name: string): Promise<boolean> {
  const id = reminderIdFromAlarm(name);
  if (!id) return false;
  const r = await db.reminders.get(id);
  if (r && r.status === 'scheduled') await notify(r);
  return true;
}

/**
 * At browser start and on install: notify reminders whose time passed while the browser was closed, and
 * make sure every future one has its alarm.
 */
export async function syncReminders(now = new Date()): Promise<void> {
  const all = await listReminders();
  for (const r of missedReminders(all, now)) await notify(r);
  const alarms = alarmsApi();
  if (!alarms) return;
  for (const r of all) {
    if (r.status !== 'scheduled' || new Date(r.remindAt).getTime() <= now.getTime()) continue;
    if (!(await alarms.get(alarmName(r.id)))) await schedule(r);
  }
}

/** The reminder a notification belongs to, for opening it in the Graveyard. */
export function reminderIdFromNotification(id: string): string | null {
  return reminderIdFromAlarm(id);
}
