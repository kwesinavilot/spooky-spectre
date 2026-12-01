# Spec 9 — Version Comparison and Resurrection (Requirements)

Saved agreements change. Spec 9 shows what changed between two saved versions, explains it if asked, and
brings the old clause back beside the new one when the user returns to a changed agreement. Rules:
`product.md` ("Scare with memory", "Remember only what was observed"), `design.md` §5.2 (Resurrection),
§6E (Changes, Recheck) and Flow 5.

## R1 Comparing two versions

- R1.1 Sections of the two versions are paired by heading, ignoring numbering and case, in document order.
  A paired section whose text differs is **changed**; one only in the new version is **added**; one only in
  the old version is **removed**.
- R1.2 A changed section shows its words with removed text struck through and added text underlined
  (DiffText). Shape carries the meaning, not only colour.
- R1.3 The comparison is computed on the device, from saved text only. Two versions with the same text
  have no changes.

## R2 The Changes view (Graveyard)

- R2.1 Changes lists saved agreements that have two or more versions. Opening one compares the latest
  version (B) with the one before it (A); the user can pick any two.
- R2.2 The view shows the agreement title, version chips "A · date" to "B · date", summary chips (changed,
  added, removed), the note "A changed policy is not a new consent", and for each changed section a
  Version A card and a Version B card.
- R2.3 **Compare** on an agreement in the Graveyard opens Changes for it.

## R3 Explain changes (AI, optional)

- R3.1 Needs a connected AI model. Before sending, the view shows what will be sent: the changed
  sections, old and new, within the token budget. Nothing is sent until the user presses Explain.
- R3.2 The answer is a short summary and a list of points. Each point cites the old or new passage it
  comes from; a point without a valid citation is not shown. It may list what the text does not say.
- R3.3 The answer never says a clause is legal or illegal, never states amounts or dates not in the text,
  and never treats a changed policy as a new consent.

## R4 Recheck (side panel)

- R4.1 The Page tab shows **Recheck** beside a saved agreement whose address is the current page.
- R4.2 Recheck reads the page on the device. Same text: "No changes in the text." Different text: it saves
  a new version and shows the change, with **Compare versions** opening Changes for the pair.
- R4.3 Recheck is manual. Specter never rechecks on its own.

## R5 Resurrection

- R5.1 When the user analyzes a page whose saved agreement has different text (a revisit), or Recheck finds
  a change, the panel shows the most changed section: the old passage rises beside the new one, with the
  words removed and added.
- R5.2 It says what is known: "You saved this on <date>", or, only if the user recorded accepting it,
  "You recorded accepting this on <date>". It never says the user agreed to the new text.
- R5.3 Motion follows the effect level: Immersive, the old column rises and fades in over 500 ms with one
  ghost; Subtle, a 150 ms crossfade; Quiet or reduced motion, instant. It plays once.

## R6 Asking about changes

- R6.1 When the analyzed agreement has a saved, different version, Ask offers "What changed since I saved
  this?". Questions about changes send the changed sections, old and new, labelled with their dates, and
  the answer cites them.

## Acceptance

Save Streamly terms v1. Open v2 at the same address and analyze it: the Resurrection card shows the
privacy clause, "aggregated" removed and "and affiliated companies" added. Recheck on v2: "No changes in the
text" after saving. Compare versions opens Changes with one changed section. Explain changes, if AI is
connected, cites both passages. Ask "What changed since I saved this?" and get a cited answer.
