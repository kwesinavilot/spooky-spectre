# Spec 12 — Help Center (Design)

| Piece | Where |
| --- | --- |
| Markdown parser (pure, tested) | `packages/core/src/markdown/index.ts`: `parseMarkdown`, `parseInline`, `slugify`, `plainText` |
| Content | `packages/help/src`: `articles/*.md`, `faq.md`, `legal/terms.md`, `legal/privacy.md`, `releases.ts`, catalog in `index.ts` |
| Loading | `import.meta.glob(..., { query: '?raw', eager: true })`, bundled at build time |
| Search | `searchHelp(query)` in `packages/help`: article titles, descriptions and bodies, and questions |
| Renderer | `apps/extension/src/ui/Markdown.tsx`: blocks to React elements; links `help:` to article routes |
| Shell and pages | `apps/extension/entrypoints/help/`: `App.tsx` (hash router), `UtilityShell`, `HelpHome`, `ArticlePage`, `LegalPage`, `Disclaimer`, `WhatsNew` |
| Routes | `#help`, `#article/<slug>`, `#terms`, `#privacy`, `#disclaimer`, `#whats-new`; `openHelp(route)` in `src/nav.ts` |
| Coach marks | `src/ui/CoachMark.tsx`, `src/tips.ts` (Dexie `dismissedTips`) |

Operator wording: Specter is a part of Naviware ("we" in the legal pages); contact is the public issue
tracker at `https://github.com/kwesinavilot/spooky-spectre/issues`. The legal pages say they are
plain-language and have not yet been reviewed by a lawyer.
