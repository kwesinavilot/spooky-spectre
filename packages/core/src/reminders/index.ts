import type { Reminder, ReminderLead } from '../schema';

/**
 * Reminder rules (Spec 11). Pure: the user chooses the date, these functions only place the notification
 * and check what was entered. Nothing here reads an agreement or infers a date from one.
 */

/** The hour, local time, at which reminders fire. */
export const REMINDER_HOUR = 9;
export const REMINDER_LEADS: ReminderLead[] = [0, 1, 3, 7];

/** The local date of a YYYY-MM-DD string, or null when it is not a real date. */
export function parseLocalDate(date: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const out = new Date(y, mo - 1, d);
  return out.getFullYear() === y && out.getMonth() === mo - 1 && out.getDate() === d ? out : null;
}

/** When to notify: `leadDays` before the due date, at REMINDER_HOUR local time. */
export function remindAtFor(dueDate: string, leadDays: ReminderLead): Date | null {
  const due = parseLocalDate(dueDate);
  if (!due) return null;
  return new Date(due.getFullYear(), due.getMonth(), due.getDate() - leadDays, REMINDER_HOUR, 0, 0, 0);
}

export interface ReminderInput {
  title: string;
  dueDate: string;
  leadDays: ReminderLead;
}

/** A plain reason the input cannot be saved, or null when it can. */
export function reminderInputError(input: ReminderInput, now: Date): string | null {
  if (!input.title.trim()) return 'Give the reminder a name, for example "Streamly trial ends".';
  if (input.title.trim().length > 120) return 'Keep the name under 120 characters.';
  const at = remindAtFor(input.dueDate, input.leadDays);
  if (!at) return 'Choose a date.';
  if (at.getTime() <= now.getTime()) {
    return input.leadDays > 0
      ? 'That reminder time has already passed. Choose a later date or less notice.'
      : 'That date has already passed. Choose a later date.';
  }
  return null;
}

/** Upcoming reminders soonest first; past and done ones newest first. */
export function sortReminders(list: Reminder[], now: Date): { upcoming: Reminder[]; past: Reminder[] } {
  const upcoming = list
    .filter((r) => r.status === 'scheduled' && new Date(r.remindAt).getTime() > now.getTime())
    .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  const ids = new Set(upcoming.map((r) => r.id));
  const past = list.filter((r) => !ids.has(r.id)).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  return { upcoming, past };
}

/** Scheduled reminders whose time passed while the browser was closed: notify them now. */
export function missedReminders(list: Reminder[], now: Date): Reminder[] {
  return list.filter((r) => r.status === 'scheduled' && new Date(r.remindAt).getTime() <= now.getTime());
}

const ALARM_PREFIX = 'reminder:';

export function alarmName(id: string): string {
  return `${ALARM_PREFIX}${id}`;
}

export function reminderIdFromAlarm(name: string): string | null {
  return name.startsWith(ALARM_PREFIX) ? name.slice(ALARM_PREFIX.length) || null : null;
}

function longDate(date: string): string {
  const d = parseLocalDate(date);
  return d ? d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : date;
}

/** The notification text. Only what the user wrote and the date they chose. */
export function reminderNotice(r: Pick<Reminder, 'title' | 'dueDate' | 'leadDays' | 'note'>): { title: string; message: string } {
  const when = r.leadDays === 0 ? 'Today' : `${r.leadDays} ${r.leadDays === 1 ? 'day' : 'days'} to go`;
  const note = r.note?.trim() ? ` ${r.note.trim()}` : '';
  return { title: `Specter reminder: ${r.title}`, message: `${when}: ${longDate(r.dueDate)}.${note}` };
}

/** "1 day before", "On the day". */
export function leadLabel(lead: ReminderLead): string {
  return lead === 0 ? 'On the day' : `${lead} ${lead === 1 ? 'day' : 'days'} before`;
}
