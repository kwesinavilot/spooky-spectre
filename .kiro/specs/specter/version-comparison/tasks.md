# Spec 9 — Version Comparison (Tasks)

Status: **closed in v0.14.0**, with the Chrome check (task 10) open. `[x]` means built and checked in the
repository by tests and typecheck.

- [x] 1 `compareVersions`, `pairSections` (LCS over heading keys), `diffWords`, `mostChanged`, `excerptParts`,
  `sideOf`, with 7 unit tests including a property test and the Streamly v1 and v2 demo pages
  (`packages/core/test/extract/compare.test.ts`). _R1_
- [x] 2 `ChangeExplanation` schema and `explainChanges` with 3 unit tests (`packages/ai/test/changes.test.ts`). _R3_
- [x] 3 `src/versions.ts` (`previousFor`, `recheck`, `changeSections`, `isChangeQuestion`) and
  `findingsStore.previous`. 4 tests (`apps/extension/test/versions.test.ts`). _R4, R5.1, R6_
- [x] 4 Resurrection card (`src/ui/Resurrection.tsx`) with motion per effect level, in Findings after a revisit
  and on the Page tab after Recheck. Shown in the side panel, not drawn on the web page. _R5_
- [x] 5 Recheck on the Page tab, for a saved agreement at the current address. _R4_
- [x] 6 Graveyard Changes view (`src/ui/ChangesView.tsx`): agreements with two versions, version pickers,
  summary chips, paired cards, Compare from the list and the detail, `#changes=<id>&a=&b=`. _R2_
- [x] 7 Explain changes with the "what will be sent" preview. _R3_
- [x] 8 Ask about changes: the suggestion and the saved and current passages for questions about change. _R6_
- [x] 9 Docs (`docs/versions.md`), changelog, version 0.14.0, Spec 6 task 18.
- [ ] 10 Chrome check of the acceptance steps in `requirements.md`. **To do by the user.** _Acceptance_

## Not done here

`pairSections` is internal to `compareVersions`, not exported on its own.
