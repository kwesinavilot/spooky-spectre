# Spec 15 — Possessed mode and automatic findings (Requirements)

Status: built in v0.18.0, at the user's request for Kiroween. Decisions agreed on 2026-10-31:
- no daily caps on Possession; once per finding per page load stays;
- automatic on-device highlights, on by default;
- automatic AI analysis as an opt-in;
- a fourth, opt-in effect level, Possessed, with every effect proposed "and more", including flashing.

## R1 No daily caps

1. Possession fires for every verified, high-impact finding (confidence at least 0.85) at a moment of
   agreement, on any site, any number of times a day.
2. Once per finding per page load. A repeat moment haunts the marker instead.

## R2 Automatic on-device findings

1. When detection finds an agreement page (terms, privacy policy, cookie policy, EULA, subscription terms or a
   sign-up consent box), the content script extracts it on the device and runs `ruleFindings`.
2. Rules cover automatic renewal, charges after a trial, no refunds, cancellation deadlines, arbitration and
   class-action waivers, selling data (high); sharing data, terms changing without notice, accounts closed at
   any time, broad content licences (medium).
3. Quotes are exact clauses, so the quote check passes by construction. A clause with a negation is skipped,
   except "no refunds". At most 12.
4. Findings are marked on the page at once, with the same markers and effects as AI findings, and labelled
   "Found on device". The side panel shows them in Findings without pressing Analyze.
5. Nothing is sent. Findings live in the content script's memory. On by default; a Settings switch turns it off.

## R3 Automatic AI analysis (opt-in)

1. Off by default. Turning it on shows what will happen (clauses of each detected agreement go to the provider,
   with no preview) and needs Turn on.
2. The content script hands the extracted agreement to the background worker, which checks it, runs the
   analysis with the chosen provider and model, verifies every quote, and sends the findings back to the tab.
3. Each agreement is sent once per version while the worker lives (cache by document hash, in memory).
4. A daily token budget (10k, 30k, 60k or 120k; default 30k) stops it. Manual analysis is not counted.
5. Excluded and paused sites are never read.

## R4 Possessed mode

1. A fourth level above Immersive. Choosing it shows a warning about flashing light, sound and jump scares,
   naming photosensitive epilepsy; Cancel is the default.
2. Fires the moment a verified, high-impact finding is detected on the page (once per page load), as well as
   at the usual moments.
3. Effects: the page drains to grey except the clause, the button and the warning; white lightning; a ghost
   lunges at the screen; blood drips from the top; the edges darken and breathe; hands creep toward the button
   and stop short; a face rises behind the warning and its eyes follow the pointer; the clause shivers; five
   ghosts drift past; the cursor becomes a ghost; a stinger, a drone and a heartbeat play; the device's voice
   whispers the warning; the warning types itself out.
4. Flashing: bursts of at most three flashes in any second, white, never saturated red (WCAG 2.3.1 general and
   red flash thresholds). Flashing, sound and the whisper each have their own switch.
5. Never blocks: every layer ignores the pointer, nothing covers the button, the site's click always works.
   Esc ends everything. Reduced motion (while respected) still switches it to the Quiet look.
6. Audio and speech follow the browser's autoplay rules: they may stay silent until the user has interacted with
   the page. Specter does not work around that.

## Acceptance (Chrome)

- Streamly terms page: markers appear without opening Specter; Findings shows them with "Found on device".
- Possessed, Streamly sign-up: on load the page drains, flashes, hands reach for "Start free trial", the warning
  types out; Esc ends it at once; the button still works.
- With automatic AI on and a model chosen: findings are replaced by AI ones within seconds; the budget line
  counts them.
