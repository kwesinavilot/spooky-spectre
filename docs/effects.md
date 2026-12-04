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
page"). At most once per site per day and three times a day overall.

In Immersive mode: a vignette on the outer 12% of the screen, slow red pulses on the clause, three
drifting ghosts, and a callout beside the button, for example "Before you press this: renews at
GHS 120 per month (§4.2)", with "Why am I seeing this?".

## Limits

- No flashing; pulses at most once per second.
- Nothing on page load, nothing looping, nothing appears suddenly at full size.
- Never over the site's buttons, form fields, the clause or the callout. The click always works.
- Esc dismisses everything. Sound is opt-in and off by default.

## Sound

Settings has a "Possession sound" switch, off by default and available only in Immersive. When it is
on, one soft low chord (Web Audio, under 1 s) plays as Possession starts. It never plays on page load,
under reduced motion, or in Subtle or Quiet, and it stops when the callout closes (Esc, Dismiss or the
8 s hold). If the browser blocks audio before the user has interacted with the page, it stays silent;
Specter does not work around that. Not yet heard in Chrome.
