# Reminders

**Status: built in v0.16.0 (Spec 11, `.kiro/specs/specter/reminders`), not verified in Chrome.**
Brought forward from post-MVP at the user's request.

A reminder is one browser notification before a date the user enters, such as a trial end. Specter never
works out, suggests or prefills a date from an agreement.

## Behavior

- **Where:** the Graveyard's Reminders view (`graveyard.html#reminders`), and "Add a reminder" on a saved
  agreement (`#reminders&for=<agreementId>`, which preselects it).
- **Form:** name (≤120), date (`input type=date`, today or later), notice (on the day, or 1, 3 or 7 days
  before), optional saved agreement, optional note (≤300). A reminder time already passed is refused with
  a one-line reason.
- **When:** 09:00 local time, `leadDays` before the date. `remindAt` is stored as an ISO time when saved.
- **Firing:** one `chrome.alarms` alarm per reminder, named `reminder:<id>`. When it fires, the service worker
  shows one `chrome.notifications` notification with the user's name, the date and the note, and sets the
  status to `notified`. Clicking it opens Reminders.
- **Browser closed:** `syncReminders` runs on install and on browser start. It notifies scheduled reminders
  whose time has passed and recreates missing alarms for future ones.
- **List:** Upcoming (scheduled, soonest first) and Past and done. Status chips: Scheduled, Reminded, Done.
  Mark done clears the alarm; Delete has an inline confirm.

## Data

- Dexie version 3, table `reminders` (`id, remindAt, agreementId, status`).
- Export JSON includes `reminders` (older files without it still parse). Delete all clears the table and
  every alarm, and its confirm names the count. Deleting an agreement keeps its reminders without the link.
- Nothing is sent anywhere.

## Permissions

`alarms` and `notifications` are now in `permissions` in `wxt.config.ts`. Chrome shows "Display
notifications" at install, and may ask existing users to accept it on update.

The service worker now loads the local database to handle alarms, so `background.js` grew from 64 kB
to 168 kB in the production build.

## Code

| Part | File |
| --- | --- |
| Rules (pure) | `packages/core/src/reminders/index.ts`, tests in `packages/core/test/reminders/` |
| Storage, alarms, notifications | `apps/extension/src/reminders.ts`, tests in `apps/extension/test/reminders.test.ts` |
| Background wiring | `apps/extension/entrypoints/background.ts` |
| UI | `apps/extension/src/ui/RemindersView.tsx`, `entrypoints/graveyard/App.tsx` |
