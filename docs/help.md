# Help Center and utility pages

Spec 12 (`.kiro/specs/specter/help-center`). **Status:** built and tested by unit tests. Not yet checked in
Chrome.

## Where the content lives

All of it is markdown in `packages/help/src`, bundled at build time with `import.meta.glob`. Nothing is
fetched.

| File | Shown as |
| --- | --- |
| `articles/<slug>.md` | One Help article per catalog entry in `packages/help/src/index.ts` (26 articles, 4 categories) |
| `faq.md` | Common questions on the Help page (each `## Question` and its text) |
| `legal/terms.md`, `legal/privacy.md` | Terms of Service and Privacy Policy |
| `releases.ts` | What's new: release notes and "Coming later" |

To add an article: add an entry to `HELP_ARTICLES` and a file `articles/<slug>.md`. The help test fails if
an entry has no body, a file has no entry, a `help:` link points nowhere, or the text has placeholders
or banned words.

## Markdown

`parseMarkdown` in `packages/core/src/markdown` reads `##` and `###` headings, paragraphs, `-` and `1.` lists,
`**bold**`, `` `code` `` and links to `help:<slug>`, `#anchor` and `https:` addresses. Anything else stays
text. `src/ui/Markdown.tsx` turns the result into React elements; there is no HTML path.

## The pages

`help.html` with hash routes: `#help`, `#article/<slug>`, `#terms`, `#privacy`, `#disclaimer`, `#whats-new`.
`openHelp(route)` in `src/nav.ts` opens one. The top bar underlines the current page.

- **Help:** search across articles and questions (`searchHelp`), three quick-start cards, common questions
  as `<details>`, the articles by category, and "Still stuck?" with Report a problem, which opens the
  project's public issue tracker.
- **Terms and Privacy:** a table of contents from the headings, sticky on wide screens, and prose up to
  640 px. They name the operator as Naviware ("Specter, a part of Naviware") and say they have not yet been
  reviewed by a lawyer.
- **Disclaimer:** four principles, the label legend, and the professional-advice line.
- **What's new:** the latest release with a "Latest" chip, and "Coming later", marked "Not promised".

Links in: the side panel Settings footer (What's new, Privacy, Help, Disclaimer, version), the Findings
footer (Read the disclaimer), the popup's Help link, and every full-page "?" button.

## Coach marks

Three one-time tips in the side panel: on the Page tab when an agreement is detected, on Findings, and on an
empty Ask thread. Each sits in the flow, never over content. "Got it" stores the dismissal in the Dexie
`dismissedTips` table; Settings has "Show tips again".
