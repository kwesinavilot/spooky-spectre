# Spec 12 — Help Center, Utility Pages and Coach Marks (Requirements)

Rules: `design.md` §6F (utility pages), §11 (copy), `structure.md` (help content is markdown in
`packages/help`), `product.md` (tone, no legal advice). References: `docs/design/Help.png`,
`Terms of Service.png`, `Privacy Policy.png`, `Disclaimer.png`, `What's new.png`.

## R1 Utility shell

- R1.1 One full-page tab (`help.html`) with a top bar: logo and nav (Help, Terms, Privacy, Disclaimer, What's
  new), the current page underlined in `--ghost`. Pages are hash routes, so each can be linked directly.
- R1.2 Reachable from the side panel Settings footer (What's new, Privacy, Help, version), the popup, every
  full-page "?" button, and the Help nav. The disclaimer is also linked from the Findings footer.

## R2 Help

- R2.1 Eyebrow, "How can we help?", a search field over articles and common questions.
- R2.2 Three quick-start cards: Analyze an agreement, Check the source, Save and compare.
- R2.3 Common questions as `<details>`, including cookie banners in frames, partial coverage, key storage and
  Quiet mode.
- R2.4 Articles by category; each opens as its own page from the bundled markdown. Every catalog entry has a
  body. Articles describe only what Specter does today.
- R2.5 "Still stuck?" card with Report a problem, which opens the project's public issue tracker. No
  placeholder contact.

## R3 Terms, Privacy, Disclaimer, What's new

- R3.1 Terms and Privacy: two columns, a sticky table of contents built from the headings, prose up to 640 px
  wide. No placeholders (`[YOUR COMPANY NAME]` and the like); a test fails if any remain.
- R3.2 The Privacy page matches the privacy steering and what the code does.
- R3.3 Disclaimer: four principle cards, a legend of the labels, and a professional-advice line.
- R3.4 What's new: the latest release (emphasis border, "Latest"), a "Coming later" card marked "Not
  promised", bundled with the extension. Nothing is fetched.

## R4 Markdown

- R4.1 Help content is markdown. It is rendered as React text and elements, never as HTML. Supported:
  `##` and `###` headings, paragraphs, `-` and `1.` lists, `**bold**`, `` `code` ``, and links to other
  articles (`help:slug`), page anchors and `https:` addresses. Anything else stays text.

## R5 Coach marks

- R5.1 A few one-time tips in the side panel (Page, Findings, Ask). Each is dismissible, remembered in the
  `dismissedTips` table, and never covers content. Help can show them again.

## Acceptance

Open Help from the popup: search "cookie" finds the cookie article and question. Open an article. Open
Terms: no placeholder text; the table of contents jumps to sections. The side panel Settings footer opens
What's new and Privacy. Dismiss a tip; it stays dismissed after reopening the panel.
