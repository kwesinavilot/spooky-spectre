# Spec 13 — Accessibility, Polish and Performance (Requirements)

Rules: `design.md` §1.7, §5 (motion, UI transitions), §9 (accessibility checklist), §10 (security in the UI),
§13 (definition of done). This spec audits what was built in Specs 1 to 12 and fixes what falls short.

## R1 Automated checks

- R1.1 A test reads every component file and fails when: a raw button has no `type` or no visible focus
  style; an input, select, textarea or summary has no focus style; anything removes the focus outline; a
  div, span, li or p has an `onClick`; `dangerouslySetInnerHTML` is used; an image has no `alt`; or a link
  opens a new tab without `noopener`.
- R1.2 Contrast of every token pair used for text and UI is tested (existing `contrast.test.ts`).
- R1.3 Help content has no banned words ("illegal", "unlawful", "scam", "trust score") and no placeholders.

## R2 Fixes from the audit

- R2.1 Every control the check flags gets a visible 2px `--ghost` focus style; no `outline-none`.
- R2.2 Targets at least 44 by 44 px where the check or the review finds smaller ones.

## R3 Motion polish

- R3.1 Side panel tab switch: 120 ms opacity fade. Drill-in: 160 ms fade. None under Quiet or reduced motion.

## R4 Release checks

- R4.1 Lint, typecheck, all unit tests and the real-page corpus pass.
- R4.2 The extension builds; bundle sizes are recorded, including the content script, which loads on pages.

## R5 Manual checks (the user)

Keyboard-only walkthrough of each surface, a screen reader pass on the side panel, 200% zoom without
horizontal scroll in the side panel, and each effect level with reduced motion on and off.
