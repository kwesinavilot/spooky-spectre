import './glob-env';

/**
 * Specter's bundled help content (Spec 12). Articles, common questions and the legal pages are markdown
 * files in this package, bundled at build time; nothing is fetched. The markdown is parsed by
 * `parseMarkdown` in @specter/core and rendered as text, never as HTML.
 */
export interface HelpArticle {
  slug: string;
  title: string;
  category: HelpCategory;
  description: string;
}

export const HELP_CATEGORIES = ['Getting started', 'How-tos', 'Guides', 'Trust and safety'] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

/** The public issue tracker: the only contact, so no address is invented. */
export const SUPPORT_URL = 'https://github.com/kwesinavilot/spooky-spectre/issues';

export const HELP_ARTICLES: HelpArticle[] = [
  // Getting started
  { slug: 'what-specter-does', title: 'What Specter does and does not do', category: 'Getting started', description: 'Its three jobs, and its honest limits.' },
  { slug: 'first-analysis', title: 'Your first analysis in two minutes', category: 'Getting started', description: 'From a terms page to your first verified finding.' },
  { slug: 'pin-toolbar', title: 'Pin Specter to your browser toolbar', category: 'Getting started', description: 'Keep Specter one click away.' },
  { slug: 'effect-levels', title: 'Possessed, Immersive, Subtle and Quiet', category: 'Getting started', description: 'What each effect level shows on the page.' },

  // How-tos
  { slug: 'get-api-key', title: 'How to connect an AI model', category: 'How-tos', description: 'Your own key, kept only in this browser.' },
  { slug: 'ollama-local-model', title: 'How to use a local model with Ollama', category: 'How-tos', description: 'No key, and nothing leaves your computer.' },
  { slug: 'analyze-cookie-banner', title: 'How to read a cookie banner', category: 'How-tos', description: 'See the choices a banner offers.' },
  { slug: 'read-a-finding', title: 'How to read a finding', category: 'How-tos', description: 'Impact, evidence, and what the text does not say.' },
  { slug: 'show-original', title: 'How to check the original clause', category: 'How-tos', description: 'Show on page jumps to the exact words.' },
  { slug: 'ask-specter', title: 'How to ask about an agreement', category: 'How-tos', description: 'Questions, citations, and general background.' },
  { slug: 'save-agreement', title: 'How to save an agreement and record a choice', category: 'How-tos', description: 'Save a snapshot and note what you chose.' },
  { slug: 'search-graveyard', title: 'How to search your Graveyard', category: 'How-tos', description: 'Find saved agreements and consent records.' },
  { slug: 'compare-versions', title: 'How to compare versions', category: 'How-tos', description: 'Recheck a page and see what changed.' },
  { slug: 'set-reminder', title: 'How to set a reminder', category: 'How-tos', description: 'One notification before a date you choose.' },
  { slug: 'report-wrong-finding', title: 'How to report a wrong finding', category: 'How-tos', description: 'Tell us when Specter gets it wrong.' },
  { slug: 'export-delete-data', title: 'How to export or delete your data', category: 'How-tos', description: 'Take your data with you or erase it.' },
  { slug: 'turn-off-ghosts', title: 'How to quiet the effects', category: 'How-tos', description: 'Quiet mode and reduced motion.' },
  { slug: 'allow-block-site', title: 'How to allow, pause or exclude a site', category: 'How-tos', description: 'Control where Specter may look.' },

  // Guides
  { slug: 'free-trials-renewal', title: 'Free trials and auto-renewal', category: 'Guides', description: 'What to look for before a trial starts.' },
  { slug: 'cancellation-refund', title: 'Cancellation and refund wording', category: 'Guides', description: 'Plain words for common clauses.' },
  { slug: 'sharing-partners', title: 'What "sharing with partners" can mean', category: 'Guides', description: 'Data sharing in everyday language.' },
  { slug: 'arbitration-waivers', title: 'Arbitration and class-action waivers', category: 'Guides', description: 'Plain words, not legal advice.' },
  { slug: 'cookie-choices', title: 'Cookie choices: Accept, Reject, Manage', category: 'Guides', description: 'What each button usually does.' },

  // Trust and safety
  { slug: 'how-verification-works', title: 'How Specter checks every quote', category: 'Trust and safety', description: 'Evidence or silence.' },
  { slug: 'what-specter-cannot-know', title: 'What Specter cannot know', category: 'Trust and safety', description: 'Its limits, said plainly.' },
  { slug: 'signs-worth-checking', title: 'Signs worth checking on a page', category: 'Trust and safety', description: 'Copied sign-in pages and look-alike addresses.' },
  { slug: 'privacy-leaves-device', title: 'What leaves your device', category: 'Trust and safety', description: 'Only what you analyze, to the provider you chose.' },
  { slug: 'not-legal-advice', title: 'Not legal advice', category: 'Trust and safety', description: 'Specter explains; it does not advise.' },
];

const fileName = (path: string) => path.replace(/^.*\//, '').replace(/\.md$/, '');

const ARTICLE_FILES = import.meta.glob<string>('./articles/*.md', { query: '?raw', import: 'default', eager: true });
const LEGAL_FILES = import.meta.glob<string>('./legal/*.md', { query: '?raw', import: 'default', eager: true });
const FAQ_FILE = import.meta.glob<string>('./faq.md', { query: '?raw', import: 'default', eager: true });

/** Article markdown by slug. */
export const ARTICLE_BODIES: Record<string, string> = Object.fromEntries(
  Object.entries(ARTICLE_FILES).map(([path, body]) => [fileName(path), body]),
);

export type LegalPage = 'terms' | 'privacy';

/** Terms and Privacy markdown. */
export const LEGAL_BODIES: Record<LegalPage, string> = {
  terms: Object.entries(LEGAL_FILES).find(([p]) => fileName(p) === 'terms')?.[1] ?? '',
  privacy: Object.entries(LEGAL_FILES).find(([p]) => fileName(p) === 'privacy')?.[1] ?? '',
};

/** Common questions: each `## Question` and the text under it. */
export const FAQ_MARKDOWN: string = Object.values(FAQ_FILE)[0] ?? '';

export interface Question {
  question: string;
  answer: string;
}

export function questions(): Question[] {
  const out: Question[] = [];
  for (const chunk of FAQ_MARKDOWN.split(/^## /m).slice(1)) {
    const [first, ...rest] = chunk.split('\n');
    out.push({ question: (first ?? '').trim(), answer: rest.join('\n').trim() });
  }
  return out;
}

export function getArticle(slug: string): (HelpArticle & { body: string }) | null {
  const article = HELP_ARTICLES.find((a) => a.slug === slug);
  const body = ARTICLE_BODIES[slug];
  return article && body ? { ...article, body } : null;
}

export const QUICK_START = [
  { title: 'Analyze an agreement', text: 'Open Specter on a terms page and press Analyze agreement.', slug: 'first-analysis' },
  { title: 'Check the source', text: 'Use Show on page to see the exact words.', slug: 'show-original' },
  { title: 'Save and compare', text: 'Save a snapshot, then recheck it later.', slug: 'compare-versions' },
] as const;

export type SearchResult =
  | { type: 'article'; slug: string; title: string; description: string }
  | { type: 'question'; question: string; answer: string };

/** Search across articles (title, description, body) and common questions. Every word must match. */
export function searchHelp(query: string): SearchResult[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return [];
  const has = (text: string) => {
    const t = text.toLowerCase();
    return words.every((w) => t.includes(w));
  };
  const titleHits: SearchResult[] = [];
  const bodyHits: SearchResult[] = [];
  for (const a of HELP_ARTICLES) {
    const result: SearchResult = { type: 'article', slug: a.slug, title: a.title, description: a.description };
    if (has(`${a.title} ${a.description}`)) titleHits.push(result);
    else if (has(ARTICLE_BODIES[a.slug] ?? '')) bodyHits.push(result);
  }
  const qs: SearchResult[] = questions()
    .filter((q) => has(`${q.question} ${q.answer}`))
    .map((q) => ({ type: 'question', question: q.question, answer: q.answer }));
  return [...titleHits, ...qs, ...bodyHits];
}

export { RELEASES, COMING_LATER, type Release } from './releases';
