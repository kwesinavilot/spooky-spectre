# Spec 11 — Reminders (Requirements)

Status: built in v0.16.0. Moved into scope at the user's request (the product steering listed it as post-MVP).

Reminders let a user note a date that matters for an agreement, such as a trial end or a cancellation
deadline, and get one browser notification before it. Specter never works out the date from an agreement.

## R1 The user chooses the date

1. A reminder has a name (1–120 characters), a date (YYYY-MM-DD, chosen by the user), notice (on the day,
   or 1, 3 or 7 days before) and an optional note (≤300 characters).
2. It may be linked to a saved agreement. The link adds no date or text from the agreement.
3. Specter never computes, suggests or prefills a date from agreement text.
4. A reminder whose notification time has already passed cannot be saved; the form says why in one line.

## R2 One notification

1. The notification fires at 09:00 local time, `leadDays` before the date, through one `chrome.alarms`
   alarm per reminder.
2. It shows only the user's name, the date and the note. No agreement text.
3. A reminder that came due while the browser was closed is notified at the next browser start, once.
4. Clicking the notification opens the Graveyard's Reminders view.

## R3 Managing reminders

1. The Graveyard's Reminders view lists upcoming reminders (soonest first) and past or done ones.
2. Each can be marked done (its alarm is cleared) or deleted with an inline confirm.
3. An agreement's detail page has "Add a reminder", which opens the form linked to it.
4. Deleting an agreement keeps its reminders, without the link.

## R4 Your data

1. Export JSON includes reminders. Delete all removes them and clears their alarms; its confirm names the count.
2. Nothing is sent anywhere. Reminders live in IndexedDB on this device.

## R5 Permissions

1. The manifest adds `alarms` and `notifications`. No host permission changes.
2. The Privacy page and docs list both and what they are used for.

## Acceptance (Chrome)

- Add a reminder for tomorrow with "On the day"; it lists under Upcoming with "Notification at … 9:00".
- Use a date in the past: the form refuses it with a reason.
- From an agreement, "Add a reminder" opens the form with the agreement chosen.
- With a reminder set a minute ahead (edit `remindAt` in DevTools), the notification appears with only the
  typed text; clicking it opens Reminders; status reads "Reminded".
- Export holds the reminder; Delete all removes it.
