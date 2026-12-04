# The Graveyard

Spec 8 (`.kiro/specs/specter/graveyard`). Saved agreements and a consent ledger, kept only on this device
in IndexedDB. **Status:** built and tested by unit tests (11 core, 6 extension). Not yet checked in Chrome.

## What is saved, and when

Nothing is saved until the user acts:

| Action | What is written |
| --- | --- |
| **Save snapshot** (Findings) | One `SavedAgreement` per address and kind, and a `SavedVersion` with the extracted text, sections, coverage and verified findings |
| **Record my choice** (Findings after saving, an agreement in the Graveyard, Consent history) | A `ConsentRecord` with provenance `user_confirmed` |
| **Save** on "Save this choice?" (Page tab) | A `ConsentRecord` with provenance `observed_click` and the button's label |

Saving the same text again adds nothing and says "No changes in the text since you saved this". A new
text under the same address adds a version. If the first save had no AI findings and the new one has, the
findings are added to the saved version. These rules are `planSave` in `packages/core/src/graveyard`.

## Observed clicks

Only with "Offer to log consent choices" on (onboarding step 4). The content script listens for clicks in
the capture phase, passively: it never stops or delays the click. A click counts only when it lands inside
the detected cookie banner, on a real button (not a link) whose short label means accept or reject. Manage,
closing the banner and navigating never count. The background checks the message, keeps one offer per tab
in session storage, and the Page tab asks "Save this choice? Rejected optional cookies on example.com".
Not now drops it; navigation and closing the tab drop it too.

## The page

`graveyard.html`, 1280 wide: a left nav (Agreements, Consent history, Changes, Reminders (see [Reminders](reminders.md)),
Your data, storage used), and a search field across saved agreements (title, domain, findings, text) and
consent records (domain, choice, note, button label). `graveyard.html#agreement=<id>` opens one agreement:
its versions, the verified findings of the chosen version with quotes and sections, its consent records,
Record my choice, and Delete. Every list of records says "A record is a note, not legal proof."

Action buttons carry an icon before the label (Open, Compare, Delete, Record my choice, Add a reminder,
Export JSON, Delete all), so the label stays for screen readers and for clarity. Every change (save,
delete, record, reminder) refreshes the page that made it as well as other open extension pages
(`src/changes.ts`); before 0.17.1 the page that deleted a record kept showing it until reload, because
`runtime.sendMessage` never reaches its own sender.

## Your data

The same section appears in the Graveyard, the side panel Settings and Options: counts, size used
(`navigator.storage.estimate`, approximate), **Export JSON** (one file, saved agreements and consent records
only) and **Delete all**, which opens a dialog that names the amounts with Cancel focused. Deleting an
agreement keeps its consent records and removes their link.

## Code

| Piece | File |
| --- | --- |
| Schemas | `packages/core/src/schema.ts` (`SavedAgreement`, `SavedVersion`, `ConsentRecord`, `GraveyardExport`) |
| Rules | `packages/core/src/graveyard/index.ts` |
| Storage | `apps/extension/src/graveyard.ts`, Dexie version 2 in `src/db/database.ts` |
| Shared screens | `src/ui/ConsentForm.tsx`, `src/ui/DataSection.tsx`, `src/ui/ConfirmDialog.tsx` |
| Pages | `entrypoints/graveyard/App.tsx`, `entrypoints/sidepanel/FindingsTab.tsx` (`SaveSnapshot`), `PageExtras.tsx` |

Compare, Recheck, Changes and Resurrection are described in [Version comparison](versions.md).

## Not yet

Asking questions across all saved agreements with AI, and importing an export file, are later.
