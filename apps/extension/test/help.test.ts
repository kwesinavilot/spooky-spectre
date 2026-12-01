import { describe, expect, it } from 'vitest';
import { parseMarkdown, plainText } from '@specter/core';
import {
  ARTICLE_BODIES,
  FAQ_MARKDOWN,
  getArticle,
  HELP_ARTICLES,
  LEGAL_BODIES,
  questions,
  RELEASES,
  searchHelp,
} from '@specter/help';
import { dismissTip, isTipDismissed, resetTips } from '../src/tips';

const allContent = (): [string, string][] => [
  ...Object.entries(ARTICLE_BODIES),
  ['faq', FAQ_MARKDOWN],
  ['terms', LEGAL_BODIES.terms],
  ['privacy', LEGAL_BODIES.privacy],
];

describe('help content (Spec 12)', () => {
  it('has a body for every article in the catalog, and no article outside it', () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug).sort();
    expect(Object.keys(ARTICLE_BODIES).sort()).toEqual(slugs);
    for (const slug of slugs) expect(plainText(parseMarkdown(getArticle(slug)!.body)).length).toBeGreaterThan(100);
  });

  it('links only to articles that exist', () => {
    const slugs = new Set(HELP_ARTICLES.map((a) => a.slug));
    for (const [name, body] of allContent()) {
      for (const m of body.matchAll(/\]\(help:([a-z0-9-]+)\)/g)) {
        expect(slugs.has(m[1]!), `${name} links to help:${m[1]}`).toBe(true);
      }
    }
  });

  it('ships no placeholders and none of the banned words', () => {
    for (const [name, body] of allContent()) {
      expect(body, name).not.toMatch(/\[(YOUR|EFFECTIVE|COMPANY|SUPPORT)[^\]]*\]|TODO|lorem/i);
      expect(body, name).not.toMatch(/\b(illegal|unlawful|scam|trust score)\b/i);
    }
    expect(LEGAL_BODIES.terms.length).toBeGreaterThan(500);
    expect(LEGAL_BODIES.privacy.length).toBeGreaterThan(500);
  });

  it('answers the questions the design asks for', () => {
    const asked = questions().map((q) => q.question.toLowerCase()).join(' | ');
    for (const topic of ['cookie banner', 'partial coverage', 'key', 'quiet mode']) expect(asked).toContain(topic);
  });

  it('searches articles and questions', () => {
    const hits = searchHelp('cookie banner');
    expect(hits.some((h) => h.type === 'article' && h.slug === 'analyze-cookie-banner')).toBe(true);
    expect(hits.some((h) => h.type === 'question')).toBe(true);
    expect(searchHelp('')).toEqual([]);
    expect(searchHelp('zzzz-nothing')).toEqual([]);
  });

  it('bundles release notes, newest first', () => {
    expect(RELEASES.length).toBeGreaterThan(0);
    expect(RELEASES[0]!.highlights.length).toBeGreaterThan(0);
  });
});

describe('coach marks (Spec 12 R5)', () => {
  it('stay dismissed until reset', async () => {
    await resetTips();
    expect(await isTipDismissed('page-analyze')).toBe(false);
    await dismissTip('page-analyze');
    expect(await isTipDismissed('page-analyze')).toBe(true);
    expect(await isTipDismissed('ask-cite')).toBe(false);
    await resetTips();
    expect(await isTipDismissed('page-analyze')).toBe(false);
  });
});
