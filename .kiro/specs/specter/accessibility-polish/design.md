# Spec 13 — Accessibility, Polish and Performance (Design)

- `apps/extension/test/a11y.test.ts`: reads `.tsx` files under `apps/extension/entrypoints`, `apps/extension/src`
  and `packages/ui/src`, strips comments, and reads each opening JSX tag up to the `>` outside braces. It is
  a static check: it cannot see runtime state, so it complements the manual checks in R5, it does not
  replace them. Shared constants that hold a focus style (`focusRing`, `fieldClass`, `FOCUS`) count.
- The global `:focus-visible` rule in `src/styles.css` stays as a backstop; the check keeps explicit
  focus styles on custom controls so they survive a reset.
- Tab and drill-in fades: `.sv-tab-in` and `.sv-drill-in` in `src/styles.css`, applied only when
  `useMotionLevel()` is Immersive or Subtle. A shown tab restarts the animation because it returns from
  `display: none`.
- The audit and its results are in `docs/accessibility.md`.
