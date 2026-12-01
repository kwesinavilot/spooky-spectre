# Accessibility and performance

Spec 13 (`.kiro/specs/specter/accessibility-polish`). An audit of what Specs 1 to 12 built, against design
steering §9 and §13. **Status:** automated checks pass; the manual checks below are still open.

## Automated, run with the unit tests

| Check | Where |
| --- | --- |
| Every raw `<button>` has a `type` and a visible focus style | `apps/extension/test/a11y.test.ts` |
| Every raw `<input>`, `<select>`, `<textarea>` and `<summary>` has a visible focus style | same |
| Nothing removes the focus outline (`outline-none`) | same |
| No clickable `div`, `span`, `li` or `p` | same |
| No `dangerouslySetInnerHTML` | same |
| Images have `alt`; links that open a new tab use `noopener` | same |
| Text and UI colour pairs meet 4.5:1 and 3:1 | `packages/core/test/contrast.test.ts` |
| Help content has no banned words and no placeholders | `apps/extension/test/help.test.ts` |
| The diff rebuilds both texts exactly | property test in `packages/core/test/extract/compare.test.ts` |
| Detection and extraction stay within their time budgets on the demo pages | `packages/core/test/detect`, `test/extract` |

The component check is static: it reads the source, so it catches a missing focus style or type, not
runtime state. A global `:focus-visible` rule in `src/styles.css` is the backstop for anything else
focusable.

## Fixed in the audit

- Visible focus styles added to: the Findings filter chips and card title toggle, the Ask question field
  and citation chips, the AI connectivity provider, key, model and budget controls, onboarding's "Skip
  setup", the Graveyard version radios, the "See what will be sent" summary, and the error screen's "Try
  again" (now also 44 px high).
- `outline-none` removed from the onboarding headline and the Help page titles.
- Side panel tab switch fades in over 120 ms and drill-ins over 160 ms, as the design asks; neither moves
  under Quiet or reduced motion.
- A help article said Specter does not call a site "a scam". The banned-word check caught it; it now says
  Specter does not judge whether a site can be trusted.
- The Changes view's arrow between version chips is now an icon with a "compared with" label for screen
  readers, instead of a text arrow.

## Already in place, checked by reading the code

- Drill-in screens and the Graveyard agreement and comparison views move focus to their heading.
- Confirm dialogs are real `<dialog>` elements opened as modals, Cancel focused, focus returned on close.
- Progress and results use `aria-live="polite"`; errors use `role="alert"`.
- Toggles are `role="switch"` with `aria-checked`; segmented controls are radio groups.
- Every effect follows the effect level, and reduced motion forces Quiet unless the user turns that off.
- Extracted text and AI output are rendered as text everywhere, including help markdown.

## Sizes (production build, Chrome MV3)

| File | Size | Loaded |
| --- | --- | --- |
| `content-scripts/content.js` | 100 kB | On pages where detection runs |
| `background.js` | 64 kB | Service worker |
| `chunks/sidepanel-*.js` | 64 kB | Side panel |
| `chunks/help-*.js` | 47 kB | Help pages |
| Shared extension-page chunk | 1.21 MB | Extension pages only; mostly the AI SDK and its providers |

The large shared chunk is read from the installed extension, never downloaded, and does not load on web
pages. Loading the AI providers only when an analysis starts would shrink it; that is not done yet.

## Manual checks still open (the user)

- Keyboard-only walkthrough of the popup, side panel, onboarding, Graveyard, Options and Help.
- A screen reader pass on the side panel (VoiceOver or NVDA).
- 200% zoom in the side panel without horizontal scrolling.
- Each effect level with reduced motion on and off, on the Streamly demo.
