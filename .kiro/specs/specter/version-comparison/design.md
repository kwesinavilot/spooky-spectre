# Spec 9 — Version Comparison (Design)

## Pure logic (`packages/core/src/compare/index.ts`, unit tested)

- `sectionKey(heading)`: lower case, leading numbering (`4.2`, `§`, `Section 4`) removed, spaces collapsed.
- `pairSections(a, b)`: longest common subsequence over section keys, so order is kept and a renamed or
  moved section counts as removed plus added.
- `diffWords(before, after)`: tokens are words and the whitespace between them. Common prefix and suffix
  are trimmed, then an LCS table on the middle (capped at 1,500 tokens each side; past that the middle is
  shown as one removal and one addition). Adjacent segments of the same kind are merged. Returns
  `DiffPart[]` (`same`, `removed`, `added`), the same shape as the UI's `DiffText`.
- `compareVersions(a, b)`: `{ sections: SectionChange[], counts: { changed, added, removed, unchanged } }`.
  Each change carries the section ids and headings on both sides, both texts, and the word diff.
- `mostChanged(comparison)`: the changed section with the most changed words, for Resurrection.

Inputs are `Pick<SavedVersion | ExtractedDocument, 'text' | 'sections'>`, so a fresh extraction can be
compared with a saved version.

## AI (`packages/ai/src/changes.ts`)

`explainChanges({ provider, model, apiKey, changes, signal })`. Each change is sent as `[old:<id>]` and
`[new:<id>]` passages, cut to the budget. The model returns `ChangeExplanation` JSON (core schema):
`summary`, `points[{ text, citations }]`, `notStated[]`. Citations are kept only if they name a passage
that was sent; points left with none are dropped. Prompt version `changes-v1`.

## Extension

- `src/versions.ts`: `previousFor(doc)` finds the saved agreement for the document's address and kind and,
  if its latest text differs, returns it with the comparison and whether the user recorded accepting it.
  `recheck(agreement, tabId)` extracts the page, keeps the saved kind, and saves a new version through
  `saveSnapshot` when the text differs.
- `findingsStore` gains `previous` (set after each analysis, cleared on a new one).
- `src/ui/Resurrection.tsx`: the card with the motion rules; reads the effect level and reduced motion.
- `src/ui/ChangesView.tsx`: the Graveyard Changes view and Explain changes.
- Graveyard deep link `#changes=<agreementId>&a=<versionId>&b=<versionId>`.
- Ask: when `previous` exists, the suggestion "What changed since I saved this?", and questions about
  change (change, changed, differ, different, new, update, updated, since, before, was) add the changed
  passages as sections `was:<id>` ("Saved <date>: <heading>") and `now:<id>`.

## Not in this spec

Automatic monitoring of saved policies (post-MVP). Resurrection drawn on the web page itself: it is shown
in the side panel and the Graveyard, where both passages can sit side by side without covering the site.
