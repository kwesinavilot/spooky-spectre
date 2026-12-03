# Spec 11 — Reminders (Design)

## Core (`packages/core`)

- `schema.ts`: `ReminderLead` (0 | 1 | 3 | 7) and `Reminder` `{ id, title, dueDate, leadDays, remindAt,
  agreementId?, note?, createdAt, status: scheduled | notified | done }`. `GraveyardExport.reminders`
  defaults to `[]` so older export files still parse.
- `reminders/index.ts` (pure): `REMINDER_HOUR = 9`, `REMINDER_LEADS`, `parseLocalDate`, `remindAtFor`,
  `reminderInputError`, `sortReminders`, `missedReminders`, `alarmName` / `reminderIdFromAlarm`
  (`reminder:<id>`), `reminderNotice`, `leadLabel`.
- `graveyard/index.ts`: `deleteAllSummary` counts reminders when given.

## Extension

- Dexie version 3: table `reminders: 'id, remindAt, agreementId, status'`.
- `src/reminders.ts`: add, list, delete, complete, `handleReminderAlarm`, `syncReminders`,
  `clearReminderAlarms`. Writes announce `graveyard-changed` so open pages reload.
- `src/graveyard.ts`: `counts`, `exportAll` and `deleteAll` include reminders; `deleteAgreement` unlinks them.
- `entrypoints/background.ts`: `alarms.onAlarm` → `handleReminderAlarm`; `notifications.onClicked` opens
  `graveyard.html#reminders`; `syncReminders` on install and start.
- `src/nav.ts`: `openReminders(agreementId?)` and `remindersFromHash` (`#reminders`, `#reminders&for=<id>`).
- `src/ui/RemindersView.tsx`: list and form. The Graveyard's nav item is enabled with the scheduled count.

## Decisions

- One alarm per reminder, not a periodic sweep: no wake-ups when nothing is due.
- `remindAt` is stored, so a time-zone change does not move a reminder already set.
- Autoplay, sound and badges are not used for reminders.
