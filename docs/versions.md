# Version comparison and Resurrection

Spec 9 (`.kiro/specs/specter/version-comparison`). Shows what changed between saved versions of an
agreement, explains it on request, and brings the old clause back when the user returns to a changed
agreement. **Status:** built and tested by unit tests. Not yet checked in Chrome.

## How versions are compared

`compareVersions(a, b)` in `packages/core/src/compare`, on the device and from saved text only:

1. Sections are paired by heading, with numbering, punctuation and case ignored ("4.2 Subscription and
   Renewal" pairs with "Subscription and renewal"), keeping document order. A section only in the new
   version is **added**, only in the old one **removed**.
2. Each pair whose text differs is **changed**, and its words are diffed: removed words are struck through
   and added words underlined (`DiffText`). Joining the parts always gives back both texts exactly (a
   property test checks this).
3. Long unchanged stretches are shortened around each change for display (`excerptParts`).

On the Streamly demo, v1 to v2 is one changed section, "5. Privacy and advertising": "aggregated" removed,
"and affiliated companies" added.

## Where it appears

| Place | When | What |
| --- | --- | --- |
| Findings (side panel) | After an analysis, when a saved version of the same address and kind has different text | Resurrection card; after Save snapshot, **Compare versions** |
| Page tab, "Saved from this site" | **Recheck** on the saved page | "No changes in the text", or the new text saved as a version with the Resurrection card and **Compare versions** |
| Graveyard, Changes | Any agreement with two or more versions | Version chips A → B, counts, "A changed policy is not a new consent", Version A and B cards per section, **Explain changes** |
| Ask | When the analyzed agreement has a saved, different version | "What changed since I saved this?"; questions about change get the old and new passages |

Recheck is manual. Specter never rechecks on its own.

## Resurrection

The card shows the most changed section, then and now. It says only what Specter knows: "You saved this
on <date>", or "You recorded accepting this on <date>" when the user recorded accepting it. It never says
the user agreed to the new text. Motion follows the effect level: Immersive, the old passage rises and
fades in over 500 ms with one ghost; Subtle, a 150 ms crossfade; Quiet or reduced motion, no motion. The
Changes view uses the same rise for the Version A cards. It is shown in the side panel and the Graveyard,
not drawn on the web page.

## Explain changes

Needs a connected AI model. The card shows what will be sent (old and new passages of the changed sections,
within the token budget) before anything is sent. `explainChanges` in `packages/ai/src/changes.ts` asks for
a summary, points with citations to `old:<id>` and `new:<id>` passages, and what the text does not say.
Citations are checked against the passages sent; a point without one is dropped, and with none left the
explanation is not shown.

## Code

| Piece | File |
| --- | --- |
| Diff | `packages/core/src/compare/index.ts` |
| Explanation schema | `ChangeExplanation` in `packages/core/src/schema.ts` |
| Explain changes | `packages/ai/src/changes.ts` |
| Revisit and Recheck | `apps/extension/src/versions.ts` (`previousFor`, `recheck`, `changeSections`) |
| Screens | `src/ui/Resurrection.tsx`, `src/ui/ChangesView.tsx`, `PageExtras.tsx`, `FindingsTab.tsx`, `AskTab.tsx` |
