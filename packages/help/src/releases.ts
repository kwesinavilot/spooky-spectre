/** Release notes, bundled with the extension (design steering §6F). Newest first. Nothing is fetched. */
export interface Release {
  version: string;
  /** ISO date. */
  date: string;
  summary: string;
  highlights: { title: string; text: string }[];
}

export const RELEASES: Release[] = [
  {
    version: '0.18.0',
    date: '2026-10-31',
    summary: 'Possessed mode, and findings that appear without a click.',
    highlights: [
      { title: 'Possessed.', text: 'A fourth effect level for the brave: lightning, whispers, hands and a face that watches you.' },
      { title: 'Found on device.', text: 'Clauses that matter are marked the moment an agreement is detected. Nothing is sent.' },
      { title: 'Analyze automatically.', text: 'Optional: send detected agreements to your AI model without a click, within a daily budget.' },
      { title: 'No daily limits.', text: 'A serious clause gets the full warning every time.' },
    ],
  },
  {
    version: '0.17.0',
    date: '2026-10-31',
    summary: 'Signs worth checking: what Specter notices about a page before you type into it.',
    highlights: [
      { title: 'Look-alike addresses.', text: 'Addresses that copy a well-known company, one character at a time.' },
      { title: 'Sign-in pages.', text: 'A company name on a page that asks for a password at an address it does not use.' },
      { title: 'Signs, not verdicts.', text: 'Specter says what it saw. Whether to trust a site stays your call.' },
      { title: 'Look closer with AI.', text: 'Optional, previewed, and sent only when you press Send.' },
    ],
  },
  {
    version: '0.16.0',
    date: '2026-10-31',
    summary: 'Reminders for the dates you choose, and a little more control.',
    highlights: [
      { title: 'Reminders.', text: 'One notification before a trial end or deadline you enter. Specter never works out the date.' },
      { title: 'Excluded sites in Options.', text: 'The same list as Settings, in either place.' },
      { title: 'Possession sound.', text: 'An optional soft tone in Immersive mode. Off unless you turn it on.' },
    ],
  },
  {
    version: '0.15.0',
    date: '2026-10-31',
    summary: 'The whole MVP in one place: find the clauses that matter, with the receipts, and remember what changed.',
    highlights: [
      { title: 'Contract Exorcist.', text: 'Plain-language findings, each tied to the exact words it comes from.' },
      { title: 'Spectral Vision.', text: 'Highlights and ghosts on the page, in Immersive, Subtle or Quiet.' },
      { title: 'Ask Specter.', text: 'A conversation about the agreement, with citations, or an honest "the terms do not say".' },
      { title: 'The Graveyard.', text: 'Save snapshots and consent records on your device, then compare versions.' },
      { title: 'Bring your own AI.', text: 'Optional keys, a preview before sending, and an on-device fallback.' },
      { title: 'Help Center.', text: 'Guides, answers and these release notes, all bundled with the extension.' },
    ],
  },
];

export const COMING_LATER = [
  'Scheduled rechecks of saved policies, with your permission per site',
  'PDF agreements and a light theme',
];
