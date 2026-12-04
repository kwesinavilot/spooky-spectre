# Spec 14 — Signs worth checking (Design)

## Core (`packages/core`)

- `schema.ts`: `PageSignKind`, `PageSign { kind, strength, domain, brand?, brandDomain?, target?, field?, quote? }`,
  `PageInvestigation`. `DetectionResult.pageSigns` is optional so stored results from older versions parse.
- `signs/brands.ts`: 22 brands often copied (PayPal, Apple, Microsoft, Google, Amazon, Netflix, Facebook,
  Instagram, WhatsApp, DHL, MTN, Coinbase, Binance, MetaMask, Chase, Wells Fargo, Bank of America, Steam,
  Spotify, LinkedIn, Dropbox, DocuSign).
- `signs/domain.ts`: `registrableDomain` (two labels, three under `co.`/`com.`-style country suffixes; no
  public suffix list), `ownsDomain`, `brandOwning`, `skeleton` (folds 0/o, 1/l/i, rn/m, vv/w, digits,
  dashes), `editDistance`, `lookalikeOf` (same skeleton from 5 letters, one edit from 6, a small
  allow-list of real neighbours), `brandInHost`.
- `signs/index.ts`: `detectSigns(doc, elements, url)`, `hasStrongSign`, `signCopy`, `SIGNS_CAPTION`,
  `signPassages`, `VERDICT_WORDS`. Called from `detectPage`.

## AI (`packages/ai/src/investigate.ts`)

`investigatePassages(signs, doc, maxChars=4000)`, `buildInvestigatePrompt`, `parseInvestigation`,
`investigatePage`. Same pattern as Explain changes: one call, cited points only, verdict words dropped.

## Extension

- `tabState.ts`: badge on for agreements or strong signs.
- `popup/App.tsx`: "Signs worth checking" chip and body.
- `sidepanel/SignsCard.tsx` in the Page tab's detected state; header chip shows "Signs worth checking"
  when there is no agreement but a strong sign.

## Decisions

- No remote lists (Safe Browsing or similar): they send addresses off the device and Chrome already uses them.
- No scares: signs are heuristics; the scare rules need a verified quote.
- Moderate signs never light the dot, to keep it meaningful.
