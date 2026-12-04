# Specter documentation

Documentation for people building or evaluating Specter. It describes what exists in the code
today; plans live in `.kiro/specs/`, and user-facing help lives in `packages/help`.

| Page | What it covers |
| --- | --- |
| [Architecture](architecture.md) | Packages, surfaces, how data moves, and the rules between packages |
| [Detection and extraction](detection-extraction.md) | How Specter finds agreements and reads them (Spec 2) |
| [UI and design tokens](ui.md) | Colors, fonts, Tailwind classes, contrast checks and components |
| [Effects and scares](effects.md) | Ghosts, Possession, Resurrection and their limits |
| [The Graveyard](graveyard.md) | Saved agreements, versions, the consent ledger and your data (Spec 8) |
| [Version comparison](versions.md) | Changes, Recheck, Explain changes and Resurrection (Spec 9) |
| [Signs worth checking](signs.md) | On-device signs of copied pages and look-alike addresses, and Look closer with AI (Spec 14) |
| [Reminders](reminders.md) | User-dated reminders, alarms and notifications (Spec 11) |
| [Help Center](help.md) | Help articles, Terms, Privacy, Disclaimer, What's new, coach marks (Spec 12) |
| [Accessibility and performance](accessibility.md) | The Spec 13 audit: automated checks, fixes, sizes, manual checks left |
| [Privacy model](privacy.md) | What is read, what is stored, what leaves the device |
| [Kiroween submission](kiroween-submission.md) | Devpost write-up draft, how Kiro was used, demo outline and submission checklist |
| [Development](development.md) | Setup, commands, tests, demo pages and known tooling issues |

Status: Specs 1 to 13 are built. Spec 11 (reminders) was brought forward from post-MVP in v0.16.0. The manual Chrome
checks listed in each spec's tasks are still open. The roadmap table in
[CHANGELOG.md](../CHANGELOG.md) has the state of each spec, and [corpus/README.md](../corpus/README.md)
has the real-page results.
