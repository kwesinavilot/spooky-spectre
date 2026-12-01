# Spec 12 — Help Center (Tasks)

Status: **closed in v0.15.0**, with the Chrome check (task 8) open.

- [x] 1 Markdown parser in core (`packages/core/src/markdown`) with 3 tests, including unsafe links and raw HTML
  kept as text. _R4_
- [x] 2 Help content in `packages/help/src`: 26 articles, 8 common questions, Terms, Privacy, release notes.
  No placeholders: the operator is named as an independent open-source project and contact is the public
  issue tracker. _R2.4, R3_
- [x] 3 Utility shell with hash routes; Help home with search, quick start, questions, articles, contact. _R1, R2_
- [x] 4 Article, Terms, Privacy (sticky table of contents), Disclaimer and What's new pages. _R3_
- [x] 5 Links from the side panel Settings footer, the Findings footer, the popup and "?" buttons. _R1.2_
- [x] 6 Coach marks on Page, Findings and Ask, stored in `dismissedTips`; "Show tips again" in Settings (not in
  Help, as first planned). _R5_
- [x] 7 Tests (`apps/extension/test/help.test.ts`, 7 tests): every article has a body, links resolve, no
  placeholders or banned words, the design's questions are answered, search works, tips stay dismissed.
  Docs (`docs/help.md`) and changelog.
- [ ] 8 Chrome check of the acceptance steps in `requirements.md`. **To do by the user.**

## For the user to decide

- The Terms and Privacy text is plain-language and says it has not been reviewed by a lawyer. Have it
  reviewed before a store release.
