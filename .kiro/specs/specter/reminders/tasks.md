# Spec 11 — Reminders (Tasks)

Status: **closed in v0.16.0**, with the Chrome check (task 7) open.

- [x] 1 Core schema and pure rules (`packages/core/src/reminders`), 6 unit tests. _R1, R2.1, R4.1_
- [x] 2 Dexie version 3 and `src/reminders.ts` (add, list, done, delete, alarm, start-up catch-up). _R2, R3.2_
- [x] 3 Graveyard storage: counts, export, Delete all and agreement delete include reminders. _R3.4, R4_
- [x] 4 Background wiring and the `alarms` and `notifications` permissions; manifest test updated. _R2, R5.1_
- [x] 5 Reminders view in the Graveyard, "Add a reminder" on an agreement. The optional link after Save
  snapshot in the side panel was not built. _R3_
- [x] 6 Extension tests (`test/reminders.test.ts`), docs (`docs/reminders.md`), help article, Privacy page. _R5.2_
- [ ] 7 Chrome check of the acceptance steps in `requirements.md`. **To do by the user.**
