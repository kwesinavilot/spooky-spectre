# Privacy model

The rules are in `.kiro/steering/privacy.md`. This page records how the code meets them today.

## Built

| Rule | Where |
| --- | --- |
| No host access at install; only http/https can ever be requested | `apps/extension/wxt.config.ts` (`optional_host_permissions`) |
| Excluded domains (banking, health, email) are never read | `shouldAnalyze` in `packages/core/src/privacy.ts`, checked first in `detectPage` |
| Password, card and `cc-*` fields are never read | `isSensitive` and `SKIP_TAGS` in `packages/core/src/dom/walk.ts` |
| Form field values, placeholders and labels are never read | Detection reads only button labels (aria-label for `<input>` buttons) and link text; extraction skips labels and controls |
| Detection results carry no page body text | Labels capped at 80 characters, link text at 120; URL is origin and path only |
| API keys only in `chrome.storage.local` | `apps/extension/src/secrets.ts` |
| No `console` logging in `packages/ai` or `secrets.ts` | ESLint config |
| Background detection only after the user grants all-sites access; per-site access otherwise | `apps/extension/src/access.ts` |
| Revoking access in Chrome's settings turns detection off | `syncRegistrations` on `permissions.onRemoved` |
| Excluded and paused sites never get the detection script | `excludeMatches` in `access.ts`, plus the `shouldAnalyze` check in the content script |
| Detection results kept per tab only, cleared on navigation and close, no page text | `apps/extension/src/tabState.ts`, `backgroundHandlers.ts` |
| Extracted text and findings stay in memory until the user presses Save snapshot | `findingsStore.ts`; `saveSnapshot` in `src/graveyard.ts` is the only writer |
| Consent is never inferred: only a click on a detected accept or reject button, offered for Save, or what the user enters | `watchConsentClicks` in `entrypoints/content.ts` (passive, no `preventDefault`), the `consent-observed` check in `backgroundHandlers.ts`, `ConsentForm` |
| An observed click is kept in session storage until Save or Not now, and dropped on navigation and close | `setPendingConsent` / `clearTabState` in `tabState.ts` |
| Delete one, Delete all (with a confirm naming the amounts) and Export JSON for saved data | `deleteAgreement`, `deleteConsent`, `deleteAll`, `downloadExport` in `src/graveyard.ts`; `DataSection` |
| The export holds saved agreements, consent records and reminders only: no keys, no settings | `exportAll` (`GraveyardExport` schema) |
| Signs worth checking read only the address, the presence of password and card fields (never values), form destinations, link addresses and text, headings, the title, image alt text and form text outside labels; they are kept per tab with the detection result | `detectSigns` in `packages/core/src/signs` |
| Automatic on-device findings read the detected agreement in the content script and keep the result in that page's memory only; nothing is sent or stored | `autoFind` in `entrypoints/content.ts`, `ruleFindings` in core |
| Automatic AI analysis runs only after the opt-in and its consent; it sends the candidate clauses of detected agreements, once per version per worker lifetime, within a daily token budget (count only, in `chrome.storage.local`) | `src/autoAnalysis.ts`, `src/ui/AutoAnalysisCard.tsx` |
| Open in Specter hands the popover's card (model-written title and sentence, impact, section heading; no page text) to a newly opened panel through session storage, removed when read, ignored after 30 s | `src/openFinding.ts` |
| Look closer with AI reads the page on the device, shows the signs and passages it would send, and sends only on Send | `SignsCard.tsx`, `investigatePage` in `packages/ai` |
| Reminder notifications show only what the user typed and the date they chose; `alarms` and `notifications` are used for nothing else | `reminderNotice` in `packages/core/src/reminders`, `src/reminders.ts` |

## Planned (later specs)
- A linked policy page is read automatically during an analysis once the user has given the
  one-time consent (onboarding, changeable in Settings and Options), and on a button click
  otherwise. No cookies are sent and nothing is stored. This is the only network request before
  AI analysis.
- Before any AI call, the user sees exactly what will be sent (Spec 4 and 5).
