# Spec 8 — The Graveyard (Design)

## Data

Schemas in `packages/core/src/schema.ts` (the single source of truth):

| Schema | Fields |
| --- | --- |
| `SavedAgreement` | `id` (host + path + kind), `domain`, `url`, `kind`, `title`, `firstSavedAt`, `lastSavedAt`, `latestVersionId`, `versionCount` |
| `SavedVersion` | `id`, `agreementId`, `savedAt`, `documentHash`, `title`, `url`, `kind`, `source`, `text`, `sections`, `completeness`, `completenessReasons`, `findings` (verified only), `analysis` (`ai` or `limited`), `extractedAt` |
| `ConsentRecord` | `id`, `domain`, `recordedAt`, `subject` (`cookies` or `agreement`), `choice` (`accepted`, `rejected`, `customized`, `unknown`), `provenance` (`EvidenceType`: `observed_click`, `user_confirmed`), optional `note`, `controlLabel`, `agreementId`, `versionId` |
| `GraveyardExport` | `format: 'specter-graveyard'`, `version: 1`, `exportedAt`, `agreements`, `versions`, `consents` |

The older `AgreementRecord` (Spec 1) stays for the database test and is not written by the app.

Dexie version 2 adds `saved`, `savedVersions` and `consents`. Version 1 tables are kept, empty.

## Pure logic (`packages/core/src/graveyard/index.ts`, unit tested)

- `agreementIdFor(url, kind)` and `domainOf(url)`: host lower-cased without `www.`, path without trailing
  slash, no query or hash.
- `planSave(input)`: returns `unchanged`, `updated` (same text, findings filled in) or `saved` (new
  agreement or new version), with the rows to write. Deterministic: ids and time are passed in.
- `searchGraveyard(query, data)`: question words (the Ask stemmer), scored on title and domain (×3), finding
  summaries (×2), text and consent fields (×1). Returns agreements and consent records with a short snippet.
- `deleteAllSummary(counts)`: the confirm wording with amounts and plurals.
- `consentLabel(choice, subject, domain)`: "Accepted all cookies on example.com".
- `formatBytes`.
- `choiceForControlRole(role)` in `detect/controls.ts` (content-script safe): `accept_all` → `accepted`,
  `reject_optional` → `rejected`, anything else → none.

## Extension (`apps/extension/src/graveyard.ts`)

Dexie access: `saveSnapshot`, `listAgreements`, `getAgreement`, `listVersions`, `deleteAgreement` (its
versions too; linked consent records stay and lose the link), `addConsent`, `listConsents`, `deleteConsent`,
`counts`, `exportAll`, `deleteAll`, `storageUsed` (`navigator.storage.estimate`). Each write broadcasts
`graveyard-changed`. Records are validated with the core schemas before they are written.

## Observed clicks

Content script, only when `offerConsentLog` is on and a banner was detected: one capture-phase, passive
`click` listener. If the event path passes through the banner and a control whose label is a `detected`
accept or reject control, it sends `consent-observed` with the choice and label. It never calls
`preventDefault` or `stopPropagation`. The background validates it and keeps it per tab in
`chrome.storage.session` (`consent:<tabId>`), cleared on navigation and close, and tells open pages. The
Page tab shows the offer; Save writes an `observed_click` record, Not now drops it.

## Screens

- Findings header: Save snapshot (secondary). Result line with View, then Record my choice.
- `ConsentForm` and `DataSection` components in `apps/extension/src/ui/`, shared by the side panel,
  the Graveyard and Options.
- Graveyard: left nav, Agreements list and detail, Consent history, Your data, search across both. Deep
  link `graveyard.html#agreement=<id>`.

## Not in this spec

Compare, Recheck, Changes and Resurrection (Spec 9). Asking questions across saved agreements with AI
(later). Import of an export file.
