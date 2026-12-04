# Spec 14 — Signs worth checking (Tasks)

Status: **closed in v0.17.0**, with the Chrome check (task 6) open.

- [x] 1 Schema, brand list, address rules and `detectSigns` in core; called from `detectPage`. 13 unit tests
  (`packages/core/test/signs`). _R1, R2_
- [x] 2 `investigatePage` in `packages/ai`, 3 tests. _R4_
- [x] 3 Badge, popup state and the Page tab Signs card with Look closer with AI. _R3, R4.1_
- [x] 4 Steering: product (signs, not verdicts; moved out of Later) and design (§6G). _R2_
- [x] 5 Help article, Privacy page, `docs/signs.md`, `docs/privacy.md`, changelog. _R5_
- [ ] 6 Chrome check of the acceptance steps in `requirements.md`. **To do by the user.**

## Not done

- A demo page for signs. Sign rules skip local addresses (`localhost`, `.test`), so the demo site cannot
  show them without a non-local host name.
