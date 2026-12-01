# Spec 8 — The Graveyard (Tasks)

Status: **closed in v0.13.0**, with the Chrome check (task 10) open. `[x]` means built and checked in the
repository by tests and typecheck.

- [x] 1 Schemas `SavedAgreement`, `SavedVersion`, `ConsentRecord`, `GraveyardExport`. _R1.2, R2.1, R4.2_
- [x] 2 Pure logic: `agreementIdFor`, `planSave`, `searchGraveyard`, `deleteAllSummary`, `consentLabel`,
  `formatBytes`, `choiceForControlRole`, with 11 unit tests (`packages/core/test/graveyard`). _R1.3, R1.4, R2.3, R3.5, R4.3_
- [x] 3 Dexie version 2 and `src/graveyard.ts` storage API, with 3 tests on fake IndexedDB
  (`apps/extension/test/graveyard.test.ts`). _R1, R2, R4_
- [x] 4 Save snapshot on Findings, the result line with View, Record my choice (`SaveSnapshot` in
  `FindingsTab.tsx`, `src/ui/ConsentForm.tsx`). _R1.1, R1.5, R2.2_
- [x] 5 Observed click offer: `watchConsentClicks` in the content script, `consent-observed` checked in the
  background and kept in session storage, "Save this choice?" in `PageExtras.tsx`. 3 background tests. _R2.3_
- [x] 6 "Saved from this site" on the Page tab, up to two, with Open. _R5.1_
- [x] 7 Graveyard page: nav, Agreements list and detail (versions, findings, linked choices, delete), Consent
  history (add, delete), search across both, deep link `#agreement=<id>`. _R3_
- [x] 8 Your data (`src/ui/DataSection.tsx`, `ConfirmDialog.tsx`) in the Graveyard, side panel Settings
  (Spec 6 task 17) and Options. _R4_
- [x] 9 Docs (`docs/graveyard.md`, `docs/privacy.md`), changelog, version 0.13.0.
- [ ] 10 Chrome check of the acceptance steps in `requirements.md`. **To do by the user.** _Acceptance_
