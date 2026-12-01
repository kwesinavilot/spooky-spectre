# Spec 13 — Accessibility, Polish and Performance (Tasks)

Status: **closed in v0.15.0**, with the manual checks (task 6) open.

- [x] 1 Static component check (`apps/extension/test/a11y.test.ts`, 8 tests). _R1.1_
- [x] 2 Contrast and banned-word checks confirmed (`contrast.test.ts`, `help.test.ts`). _R1.2, R1.3_
- [x] 3 Fixes from the check and the review: focus styles, `outline-none` removed, 44 px retry button, arrow
  icon in Changes. Listed in `docs/accessibility.md`. _R2_
- [x] 4 Tab switch (120 ms) and drill-in (160 ms) fades, off under Quiet and reduced motion. _R3_
- [x] 5 Lint, typecheck, tests and production build; sizes recorded in `docs/accessibility.md`. _R4_
- [ ] 6 Keyboard walkthrough, screen reader pass, 200% zoom, effect levels with reduced motion. **To do by the
  user.** _R5_

## Not done

- Loading the AI SDK only when an analysis starts, to shrink the 1.21 MB extension-page chunk.
