# Spec 15 — Possessed mode and automatic findings (Tasks)

Status: **closed in v0.18.0**, with the Chrome check (task 7) open.

- [x] 1 No daily caps: `decideEffect` keeps only once per finding per page load; tests rewritten. _R1_
- [x] 2 `ruleFindings` in core (`packages/core/src/onDevice`), subpath export for the content script, 3 tests. _R2_
- [x] 3 Content script: automatic extraction and marking on detection; side panel loads them into Findings;
  "Found on device" chips. _R2_
- [x] 4 Automatic AI analysis in the background worker (`src/autoAnalysis.ts`), opt-in card with consent and
  daily budget (`src/ui/AutoAnalysisCard.tsx`). _R3_
- [x] 5 Possessed level: shared `EffectLevel` in core; warning (`src/ui/PossessedWarning.tsx`) in onboarding and
  Settings; part switches; onboarding preview. _R4.1, R4.4_
- [x] 6 Possessed effects (`src/possessedEffects.ts`), arrival trigger, flash pattern with a WCAG limit test.
  Steering, docs, help and changelog. _R4_
- [ ] 7 Chrome check of the acceptance steps. **To do by the user.**

## Not done

- No extension test drives the effects in a browser; they are checked by typecheck and the pure flash and
  trigger tests only.
