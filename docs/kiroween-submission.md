# Kiroween 2026 submission write-up

Draft text for the Devpost form. Items in **[CONFIRM]** are things only the author can verify; fix or
remove them before pasting. Nothing here claims a Chrome check that has not been done.

- **Category:** Costume Contest
- **Bonus prizes to tick:** Best Demo (automatic). Add Blog Prize and Social Blitz only if the posts are
  published (see the checklist at the end).

---

## Project name and tagline

**Specter** — The things you agree to online shouldn't come back to haunt you.

## Short description (for the "elevator pitch" field)

Specter is a browser extension that finds the clause you are about to agree to, shows it to you with a
verified quote, and, when it matters, haunts the page so you cannot miss it. Everything runs on your
device. AI is optional, bring-your-own-key, and only reads what you choose to send.

## Inspiration

Almost nobody reads terms of service. The clauses that cost people money are the ordinary ones: a free
trial that renews at a higher price, a refund that does not exist, a policy that quietly starts selling
your data. A summary tool can tell you these things, but a summary is easy to scroll past.

We wanted a tool that is calm when nothing is wrong and unmistakable when something is. Halloween gave
us the language for it: a ghost that only appears when a verified, serious clause meets a person about
to press the button.

## What it does

Specter has three jobs: **see the invisible, explain the consequences, remember the agreement.**

- **Detects agreements on the device.** With the user's opt-in, rules spot terms, privacy policies,
  cookie banners and subscription wording while they browse. A small dot appears on the toolbar icon.
  Nothing is sent anywhere. Without the opt-in, Specter works only on sites the user turns on one at a
  time.
- **Marks the clauses that matter.** On-device rules mark automatic renewal, charges after a trial, no
  refunds, cancellation deadlines, arbitration and class-action waivers, and selling data (high impact),
  plus sharing data, changes without notice and broad content licences (medium impact), each with its
  exact quote.
- **Explains with evidence (Contract Exorcist).** An optional AI pass writes plain-language findings.
  Every finding must quote text that exists verbatim in the document. A deterministic validator checks
  the quote and its position and drops anything that fails. Findings that fail are counted, not shown.
  Each finding shows what the document does *not* say ("Not stated: when your trial starts").
- **Haunts the page (Spectral Vision).** Highlights, ghost markers and effects at four levels:
  Immersive, Subtle, Quiet, and an opt-in **Possessed** mode. The strongest effect fires only when a
  verified, high-impact clause meets a moment of agreement: the pointer near "Start free trial", focus
  on the submit button, or "Show on page". The callout states the verified consequence with its section
  ("renews at GHS 120 per month (§4.2)") and offers "Why am I seeing this?" with the quote.
- **Remembers (The Graveyard).** The user saves agreements locally, records consent choices they
  observed or confirmed, and compares versions. **Resurrection** shows the old clause rising beside the
  new one, with the words removed and added, when a saved agreement changes.
- **Ask Specter.** Questions answered only from the agreement's text, with citations, and "The terms do
  not say" when they do not.
- **Signs worth checking.** On-device signs about a page (a look-alike address, a form that sends what
  you type to another site). Signs, never verdicts. No scare effects for signs.
- **Reminders** for dates the user enters (a trial ending, a cancellation deadline).

Specter never clicks a site's buttons, never blocks or delays a click, never gives legal advice, and
never calls a clause or a site illegal, fraudulent or unsafe.

### Possessed mode

For Kiroween we added a fourth, opt-in effect level. It fires the moment a verified serious clause is
found: the page drains to grey except the clause and the button, white lightning, a lunging ghost,
blood drips, hands creeping toward the button and stopping short, a face whose eyes follow the pointer,
five ghosts, a ghost cursor, a stinger, drone and heartbeat, and a whispered warning. Choosing it shows
a photosensitivity warning with Cancel as the default. Flashing, sound and the whisper each have a
switch. It never flashes more than three times in any second, uses white light only, and Esc ends
everything at once. This limit is covered by a test (`possession.test.ts`).

## How we built it

- **Stack:** TypeScript (strict), pnpm monorepo, WXT, Manifest V3, React 19, Tailwind, Zustand, Dexie,
  Vercel AI SDK, Zod, Vitest.
- **Packages:** `packages/core` (pure logic and Zod schemas, unit tested), `packages/ai` (every AI call),
  `packages/ui` (design system), `packages/help` (help articles), `apps/extension` (background, content
  script, side panel, Graveyard, options, onboarding). ESLint enforces the boundaries.
- **Pipeline:** rule-based detection, extraction with section ids and a completeness score,
  segmentation, candidate clauses across seven categories, structured AI analysis, then deterministic
  quote validation. AI proposes and code verifies.
- **Privacy:** no backend, no accounts, no telemetry, no remote fonts or scripts. Keys live only in
  `chrome.storage.local`. No site access is granted at install. Password and payment fields are never
  read. Full rules in [privacy.md](privacy.md).
- **Demo site:** a fictional streaming service, *Streamly*, with a signup page and two versions of its
  terms (`examples/streamly/`), used for the demo and for end-to-end checks.

## How we used Kiro

> Judges score "Technological Implementation" on how deeply Kiro was used. This section is the evidence.

### Specs: 15 specs, one per slice of the product

The product was built as 15 specs under `.kiro/specs/specter/`, each with `requirements.md` (EARS),
`design.md` and `tasks.md`: foundation, detection-extraction, candidate-segmentation, ai-providers,
clause-analysis, side-panel-overlay, onboarding, graveyard, version-comparison, ask-specter, reminders,
help-center, accessibility-polish, page-signs and possessed-auto.

What the spec approach changed:

- **Scope stayed honest.** The roadmap table in `CHANGELOG.md` records, for each spec, what was done,
  what moved to a later spec, and which manual checks remain. Work that did not fit was carried forward
  in writing instead of being quietly dropped.
- **Late ideas became specs, not patches.** Possessed mode and automatic findings (Spec 15) and Signs
  worth checking (Spec 14) were added late. Each got requirements and a design first, which exposed
  conflicts with the privacy rules before any code ("automatic AI analysis needs its own consent and a
  daily budget").
- **Compared with vibe coding:** exploratory work (effect tuning, copy) was done conversationally. Anything
  that touched privacy, verification or data storage went through a spec. **[CONFIRM: add one concrete
  example where a spec caught a problem a chat prompt would have missed.]**

### Steering: six always-on rule files

`.kiro/steering/` holds `product`, `tech`, `structure`, `design`, `privacy` and `workflow`.

- `product.md` fixes the tone and the hard rules: no verdicts, every finding needs a verified quote,
  "Scare with evidence or stay silent." It also defines the Scares section that governs when effects fire.
- `design.md` is the full design system: tokens, components, motion rules, the flashing limits, the
  accessibility checklist and the banned words. UI work in later specs matched earlier specs without being
  re-explained.
- `privacy.md` and `tech.md` turned privacy decisions into constraints Kiro applies on every change
  (permissions list, opt-in background detection, no logging of document text).
- `workflow.md` made every unit of work ship with docs, a spec tick, a changelog entry and a conventional
  commit. The result is a changelog and a `docs/` folder that describe the code that exists.

The strategy that helped most: **write the product's prohibitions down** (never "scam", never block a
click, no scare on a guess). Kiro stopped proposing features that broke them, and when product direction
changed (daily caps removed in v0.18.0), we edited one steering file and the change carried through.

### Agent hooks: six hooks in `.kiro/hooks/`

| Hook | Trigger | What it automates |
| --- | --- | --- |
| `vitest-core-on-save` | Save in `packages/core` | Runs the core unit tests |
| `typecheck-lint-ui-on-save` | Save in extension or UI | Typecheck and lint |
| `evidence-validation-on-prompt-change` | Save of an AI prompt | Runs the fabricated-quote tests, so a prompt edit cannot weaken verification |
| `extraction-on-corpus-add` | New file in `corpus/` | Runs detection and extraction on the new page |
| `pre-commit-secret-scan` | Before `git commit` | Blocks commits with API keys, disallowed remote URLs or logging of document text |
| `release-update-trigger` | After a spec task | Asks whether to run the release workflow |

The pre-commit scan matters for this project in particular: the product promises no key leaks, no remote
calls and no logged document text, and the hook enforces those promises mechanically.

### Workflows and custom agents

`.kiro/workflows/release-update.workflow.json` is a four-step workflow: analyze the git history and pick
the next semantic version (`wf-coder`), update `CHANGELOG.md` and `package.json`, review the diff
(`wf-code-reviewer`), then commit and push. The `release-update-trigger` hook offers it after each spec
task. Version bumps and changelog entries stayed consistent from v0.6.0 to v0.18.0.
**[CONFIRM: any other custom agents you made; none are in the repo.]**

### Property-based testing

`fast-check` property tests in `packages/core` cover:

- Extraction: every section starts with its heading and the sections tile the text, for generated
  documents.
- Hashing: the document hash ignores wrappers, classes and whitespace changes.
- Version comparison: the word diff reconstructs both the "before" and the "after" text exactly, for
  generated word sequences.

These are the places where a hand-written example would miss an odd boundary, and the document hash and
diff are what the "you agreed to this, it changed" feature rests on.
**[CONFIRM: add any bug a property test caught, if one did.]**

### Kiro IDE, Crew, MCP and Powers

- **IDE:** all development happened in the Kiro IDE, with specs, steering, hooks and workflows as above.
- **Kiro Crew / CLI / Web:** **[CONFIRM: say what you tried, or remove this line. Do not claim Crew for the
  Best Kiro Crew App prize unless the app was built with it.]**
- **MCP / Powers:** **[CONFIRM: the workspace has no MCP config and no power is used by the project. If
  you used the Figma, Amplitude or ElevenLabs powers during the build, say how. Otherwise leave this out
  rather than inventing it.]**

## Challenges

- **Scares that earn trust.** A scary extension that cries wolf gets uninstalled. We tied every effect to
  a verified quote and a moment of agreement, and made the daily-cap question explicit before removing it.
- **Verification of AI output.** Models paraphrase. Quotes are matched against the source with offsets,
  and unmatched findings are dropped and counted. Ask Specter matches citations loosely (brackets, "§",
  heading) and withholds an answer it cannot check instead of saying "the terms do not say."
- **Privacy under Manifest V3.** Host access is optional and requested at runtime. Detection scripts are
  registered dynamically only after the user opts in. Declining is as easy as accepting.
- **Photosensitivity.** Possessed mode needs flashing to work. It has a hard floor (three flashes per
  second, white only), a warning with Cancel as default, per-effect switches and an Esc kill switch.
- **Real pages.** On a corpus of ten saved real pages, terms and privacy pages passed 7 of 7. Cookie
  banners added by scripts passed 0 of 3 in saved copies and rely on live-page detection.

## Accomplishments we are proud of

- 15 specs, each closed with docs, a changelog entry and a commit.
- A verification step that makes "evidence or silence" a property of the code, not a prompt.
- A Possessed mode that is theatrical and still bounded by a tested flash limit.
- No backend, no telemetry, bring-your-own key.
- Checks at v0.18.0: lint clean, core 167 and extension 83 tests passed, typecheck clean.

## What we learned

- Steering written as prohibitions shapes an agent more than steering written as goals.
- A changelog that says "not yet tried in Chrome" keeps everyone, including the agent, honest.
- Specs are most valuable at the edges (privacy, consent, verification), less so for visual polish.

## What is not done yet (stated plainly)

- Manual checks in Chrome for Specs 6, 8, 9, 11, 12, 13, 14 and 15 are still open. Overlay and Possessed
  effects have not been confirmed by the author in a live Chrome session. **[CONFIRM: update this after
  you test; if you tested, replace this with what you saw.]**
- Ollama was not confirmed. Hosted-provider tests passed.
- English-only keyword patterns. No PDF analysis. Legal text (Terms, Privacy) has not been reviewed by a
  lawyer.
- Later, not built: automatic monitoring of saved policies, a reputation service, multi-browser support,
  cloud sync.

## Built with

TypeScript, React, WXT, Chrome Manifest V3, Tailwind CSS, Zustand, Dexie (IndexedDB), Zod, Vercel AI SDK,
Vitest, fast-check, Playwright, pnpm, Kiro.

## Try it

```bash
pnpm install
pnpm --filter @specter/extension build
# chrome://extensions > Developer mode > Load unpacked > apps/extension/.output/chrome-mv3
pnpm examples   # then open http://localhost:5178/streamly/signup.html
```

No login is needed. AI features need the judge's own API key (OpenAI, Anthropic, Google or a local
Ollama model). The on-device rules, highlights, Possessed mode, Graveyard and comparison work without one.
**[CONFIRM: Because the build output is gitignored, either attach a built zip to a GitHub release or
tell judges to build as above. Judges are likely to prefer a zip.]**

## Demo video outline (under 3 minutes)

Follows the demo arc in `product.md`. Record in Chrome on the device it was built for.

1. 0:00 Hook: "Nobody reads the terms." A normal Streamly signup page. Specter is silent, only a dot.
2. 0:20 Analyze. Calm, verified findings in the side panel with quotes.
3. 0:45 Move the cursor toward "Start free trial". Possession fires; callout reads the renewal clause.
   Press "Why am I seeing this?" to show the quote.
4. 1:20 Save to the Graveyard, record "Accepted".
5. 1:35 Load Streamly v2. Resurrection: old clause rises beside the new one.
6. 2:00 Ask "What changed since I agreed?" and show the cited answer.
7. 2:20 Benign page: Specter stays quiet. Switch to Quiet: ghosts stay, still.
8. 2:40 Show `.kiro/` (specs, steering, hooks) in the repo for five seconds. End on the tagline.

Use no copyrighted music. Possessed mode has flashing: put a photosensitivity note in the video
description.

## Submission checklist

Required by the rules on the Devpost page:

- [ ] **Add an open source license file** at the repository root (for example MIT) and make sure GitHub
      shows it in the About box. **There is no LICENSE file in the repo today. A submission without one is
      not eligible.**
- [ ] Repository is on **GitHub**, public. **[CONFIRM: git remote not checked.]**
- [ ] `.kiro/` is committed and not in `.gitignore` (checked: it is not ignored).
- [ ] Remove scratch files from the repo root before submitting: `$null`, `t1.tmp`, `t2.tmp`, `t3.tmp`,
      `v1.tmp` to `v5.tmp` (already ignored by `.gitignore`, so they should not be tracked).
- [ ] The README "Current status" section is out of date (it still says Specs 3 to 6 are not done). Update
      it, since judges read it first.
- [ ] Project was started after October 30, 2026. **[CONFIRM against the first commit date; the README lists
      a corpus result dated 2026-11-21 and the changelog dates v0.18.0 as 2026-10-31, so check that the
      dates are consistent and that the project is eligible.]**
- [ ] Demo video under 3 minutes, public on YouTube.
- [ ] Working app link or install instructions in the form.
- [ ] Submit before **Friday, December 4, 2026, 2:00 PM Pacific Time**.

Optional prizes:

- [ ] Social Blitz: a public post starting with `#KiroweenHackathon26`, with your favorite thing about
      Kiro and how it changed your approach. Add its URL.
- [ ] Blog Prize: a public post on a third-party blog, saying it is written for Kiroween 2026. Add its URL.
- [ ] Student, Startup, Ghost of Kiroween Past: only if they apply and you can prove them.
