# Spec 14 — Signs worth checking (Requirements)

Status: built in v0.17.0. Brought forward from post-MVP ("scam and phishing investigation") at the user's
request, with the decisions below agreed on 2026-10-31.

Specter notices a few signs that a page may not be what it seems, such as a copied sign-in page, and says
what it saw. It never decides whether a site is genuine.

## R1 Rules on the device

1. Signs are found with rules in `packages/core`, during detection, wherever detection already runs
   (background detection or a site the user allowed). Excluded and paused sites are skipped.
2. Signs: look-alike address of a listed brand; a brand name inside another address; a brand named in the
   title, main heading or image alt text of a page with a password or card field on an address the brand
   does not use; international (punycode) characters in the address; a password or card field over http,
   or a form sending one over http; a password or card form sending to another site; a request for a wallet
   recovery phrase, private key, or card or mobile-money PIN next to a field; a link whose text is one
   address and whose target is another.
3. Password and card fields are found by type and autocomplete attributes only. Values, placeholders and
   labels are never read. Brand names come from a bundled list; nothing is fetched.
4. A sign is `strong` (look-alike or brand address with a sensitive field, brand mismatch on a sign-in page,
   http sign-in, secret request) or `moderate` (the rest). At most 8, strong first.
5. A brand's own domains, and its country variants where listed, never produce brand signs. "Sign in with
   Google" style wording does not count as a brand claim.

## R2 Wording

1. Each sign says what was seen and one sentence of detail. No sign or AI text calls a site a scam, fake,
   fraudulent, phishing, genuine, legitimate, safe, unsafe, dangerous or malicious.
2. Every list ends: "Signs, not a verdict. Specter can't tell who runs a site. If you're unsure, type the
   company's address yourself."

## R3 Indicator

1. A strong sign lights the same medium toolbar dot as an agreement. No number, no other color.
2. The popup shows "Signs worth checking" with a one-line explanation.
3. The side panel Page tab shows the Signs card. No Possession, vignette, ghosts or sound for signs.
4. Specter never blocks the page or a click.

## R4 Look closer with AI

1. Only with a connected model and only on "Look closer with AI": the page is read on the device, and the
   signs plus up to 4,000 characters of the page's first sections are shown before sending. Nothing is sent
   until Send.
2. The reply is JSON with a summary, points citing `sign:<n>` or `page:<id>`, checks and not-stated items.
   Points without a citation to something sent are dropped; with none left, nothing is shown.
3. Any summary, point, check or not-stated item using a verdict word (R2.1) is dropped.

## R5 Privacy and docs

1. Signs live in the tab's detection result in session storage, cleared on navigation and close.
2. The Privacy page, `docs/privacy.md`, a help article and `docs/signs.md` describe the feature.

## Acceptance (Chrome)

- A page with a password field on a look-alike host (for example a hosts-file entry
  `127.0.0.1 paypa1.com` serving any sign-in page): the dot shows, the popup says "Signs worth
  checking", the Page tab lists "The address looks like paypal.com" with "Check this" (and, over http,
  the no-secure-connection sign).
- An ordinary page and a real sign-in page (for example accounts.google.com): no signs.
- Look closer with AI: preview lists the signs and passages; Cancel sends nothing; Send returns cited points.
