# Effects and scares

**Status: built (Spec 6 closed in v0.12.0), not verified in Chrome.** Margin markers appear automatically after an analysis.
Haunting, the spectral pointer, the Possession trigger, the callout, the vignette and drifting ghosts are
built. The effect level (Immersive, Subtle, Quiet) and reduced motion are read on each request. The
level is set in the side panel's Settings. The Chrome check (task 19) is still open. The
authoritative rules are in `.kiro/steering/design.md` §5; this page summarizes them. The overlay is Spec 6.

## The idea

Specter is used every day, so the scare must stay rare and true. The strongest effect fires only
when a verified, high-impact clause meets a user who is about to agree to it.

## Marker popover

Each margin marker opens a popover with the impact, the title, one sentence, **Open in Specter** and
**Dismiss**. Open in Specter (0.17.2) sends `open-finding` to the background, which calls
`chrome.sidePanel.open` inside the click's user gesture, so a closed side panel opens. The panel switches
to Findings, scrolls to the finding, expands it and focuses its title. A panel that was closed has lost
its analysis (findings are kept in memory only), so the background hands the popover's card (title,
impact, sentence, section heading; no page text) to the panel through `chrome.storage.session`, removed
when read and ignored after 30 s. The panel then shows it as "From the page" with a pointer to analyze
again. Before 0.17.2 the button only messaged an open panel, so with the panel closed it did nothing.

## Ghosts in every mode

| Level | Ghosts |
| --- | --- |
| Immersive | Up to three drift once across the screen during Possession |
| Subtle (default) | One ghost rises beside the clause and stays as its marker |
| Quiet, or reduced motion | The ghost marker stays, without movement |

## Effects

| Effect | When |
| --- | --- |
| Whisper | Informational finding: a short purple shimmer |
| Haunting | High or medium finding, "Show on page": a soft pulse ring, then a static outline |
| Spectral pointer | Guides to a clause that is off-screen |
| Possession | Verified high-impact finding at the moment of agreement (below) |
| Resurrection | A saved agreement changed: the old clause rises beside the new one, in the side panel and the Graveyard's Changes view (see [Version comparison](versions.md)) |

## Possession

Fires only when impact is high, the quote is verified, confidence is at least 0.85, and the user is
about to act (pointer within 120px of the submit or Accept button, keyboard focus on it, or "Show on
page"). Once per finding per page load; a repeat moment haunts the marker. The daily caps (once per site
per day, three a day) were removed in 0.18.0 at the user's request.

In Immersive mode: a vignette on the outer 12% of the screen, slow red pulses on the clause, three
drifting ghosts, and a callout beside the button, for example "Before you press this: renews at
GHS 120 per month (§4.2)", with "Why am I seeing this?".

## Possessed (0.18.0, Spec 15)

The fourth level, opt-in behind a photosensitivity warning (`src/ui/PossessedWarning.tsx`). It adds a
trigger: the moment a qualifying finding is drawn on the page (`arrive()` in `possessionOverlay.ts`), once
per page load, so it can fire as the page loads. The scene (`src/possessedEffects.ts`), held up to 10 s:

| Effect | How |
| --- | --- |
| Grey drain | `backdrop-filter: grayscale brightness contrast` over the page, with an even-odd `clip-path` leaving the clause, the button and the callout in colour; recomputed each frame |
| Lightning | White full-screen flashes at 0, 400, 800, 2600 and 3000 ms, 110 ms each: never more than three in a second (`withinFlashLimit` test). Switch: Flashing lights |
| Lunge | A large ghost scales from 15% to 170% in 0.75 s |
| Blood | Nine red drips grow from the top edge |
| Dread | Dark, breathing edges |
| Hands | Two spectral hands slide in from the sides and stop 150 px short of the button |
| Face | A ghost face fades in behind the callout; its red pupils follow the pointer |
| Shiver | The clause outline jitters by 1.5 px (movement, not brightness) |
| Ghosts | Five drift across |
| Cursor | The page cursor becomes a ghost, restored after |
| Sound | Noise stinger with a falling tone, a beating low drone, a quickening heartbeat (Web Audio). Switch: Sound |
| Whisper | `speechSynthesis` with a local voice, slow and low, reads the warning. Switch: Whisper the clause |
| Callout | Red-glow border; the text types itself out (the full text is its accessible description) |

Reduced motion (while respected) switches Possessed to the Quiet look. Browsers allow audio and speech
only after the user has clicked, tapped or typed on the page. Since 0.18.1, when Possessed fires before
that (for example on page load), sound and the whisper wait and start at the user's first click or key
press while the scene is still showing (`whenActivated`); before 0.18.1 the browser blocked them and
logged "The AudioContext was not allowed to start". One audio context is reused per page, so repeated
scares keep their sound. The drone and heartbeat end with the scene (10 s at most), by design.

## Automatic findings (0.18.0)

When detection finds an agreement page, the content script extracts it and runs `ruleFindings`
(`packages/core/src/onDevice`), then draws markers at once. Each finding quotes an exact clause, so it
passes the quote check and can trigger Possession; the popover and Findings say "Found on device". With
"Analyze automatically with AI" on, the background worker runs the AI analysis and its verified findings
replace the on-device ones. See [Privacy model](privacy.md).

## Limits

- Outside Possessed: no flashing (pulses at most once per second), nothing on page load, nothing looping.
- Possessed: never more than three flashes a second, white only; loops only while the callout is open.
- Never over the site's buttons, form fields, the clause or the callout. The click always works.
- Esc dismisses everything at once, sound and voice included.

## Sound

Settings has a "Possession sound" switch, off by default and available only in Immersive. When it is
on, one soft low chord (Web Audio, under 1 s) plays as Possession starts. It never plays on page load,
under reduced motion, or in Subtle or Quiet, and it stops when the callout closes (Esc, Dismiss or the
8 s hold). If the browser blocks audio before the user has interacted with the page, it stays silent;
Specter does not work around that. Not yet heard in Chrome.
