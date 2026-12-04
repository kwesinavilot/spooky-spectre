# Signs worth checking

**Status: built in v0.17.0 (Spec 14, `.kiro/specs/specter/page-signs`), not verified in Chrome.**

Specter notices signs that a page may not be what it seems and says what it saw. It never decides whether
a site is genuine. The rules are in `.kiro/steering/product.md` (Signs worth checking).

## Signs

| Sign | Strength | Rule |
| --- | --- | --- |
| Look-alike address | strong with a password or card field, else moderate | Same skeleton as a listed brand's domain (from 5 letters), or one edit away (from 6) |
| Brand name in another address | as above | A host part equals a brand token, or contains one of 6+ letters |
| Brand shown on a sign-in page | strong | Brand named in the title, an h1 or image alt text, a password or card field, address not the brand's. "with/via/using Brand" does not count |
| International characters | moderate | A host label starting `xn--` |
| No secure connection | strong | Password or card field on http, or a form sending one to http |
| Form sends elsewhere | moderate | A password or card form whose `action` is another registrable domain, unless the brand owning this site owns it |
| Secret request | strong | Recovery phrase, 12/24-word phrase, private key, or card/MoMo/wallet PIN in form text or h1/h2, with a field on the page |
| Link names another site | moderate | Link text that is an address, pointing to a different registrable domain (max 2) |

Local addresses (`localhost`, `127.*`, `.local`, `.test`) and excluded sites get no signs.

## What is read

Address, form `action` attributes, link `href` and text, the title, h1/h2, image alt text, and form text
outside labels and controls. Password and card fields are found by type and autocomplete; their values,
placeholders and labels are never read. Signs are stored with the tab's detection result in session storage.

## Indicator

Strong signs light the medium toolbar dot. The popup shows "Signs worth checking". The side panel Page tab
shows the Signs card. No on-page effects.

## Look closer with AI

`SignsCard.tsx`: extracts the page on the device, builds passages (`sign:n` for each sign, `page:<id>` for
up to 4,000 characters of the first sections), shows them, and sends on Send through `investigatePage` in
`packages/ai`. Points must cite something sent; text with a verdict word (`VERDICT_WORDS` in core) is dropped.

## Limits

- `registrableDomain` approximates the public suffix list, so unusual suffixes may be compared wrongly.
- The brand list is short and bundled. Pages copying other brands show only the field and form signs.
- A sign can appear on a real site; a copied page can show none. The wording says so.

## Code

| Part | File |
| --- | --- |
| Rules | `packages/core/src/signs/`, tests in `packages/core/test/signs/` |
| AI | `packages/ai/src/investigate.ts`, tests in `packages/ai/test/investigate.test.ts` |
| UI | `apps/extension/entrypoints/sidepanel/SignsCard.tsx`, `PageTab.tsx`, `popup/App.tsx`, `src/tabState.ts` |
