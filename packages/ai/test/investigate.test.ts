import { describe, expect, it } from 'vitest';
import type { ExtractedDocument, PageSign } from '@specter/core';
import { buildInvestigatePrompt, investigatePage, investigatePassages, type ChatProvider } from '../src';

const signs: PageSign[] = [
  { kind: 'lookalike_domain', strength: 'strong', domain: 'paypa1.com', brand: 'PayPal', brandDomain: 'paypal.com', field: 'password' },
];

const text = 'Log in to your account\nEnter your email and password to continue.';
const doc = {
  url: 'https://paypa1.com/signin',
  title: 'Log in',
  kind: 'other',
  source: 'page',
  text,
  sections: [{ id: 's-1', heading: 'Log in', level: 1, startOffset: 0, endOffset: text.length, anchor: { cssPath: 'h1', quote: { exact: 'Log in', prefix: '', suffix: '' } } }],
  documentHash: 'h',
  completeness: 1,
  completenessReasons: [],
  extractedAt: '2026-10-31T09:00:00.000Z',
} as unknown as ExtractedDocument;

const fake = (reply: string): ChatProvider => ({ id: 'openai', complete: async () => reply });

describe('Investigate this page (Spec 14 R4)', () => {
  it('sends the signs first, then a short slice of the page', () => {
    const passages = investigatePassages(signs, doc);
    expect(passages.map((p) => p.id)).toEqual(['sign:1', 'page:s-1']);
    expect(investigatePassages(signs, doc, 10)[1]!.text).toHaveLength(10);
    const prompt = buildInvestigatePrompt('paypa1.com', passages);
    expect(prompt).toContain('Page address: paypa1.com');
    expect(prompt).toContain('[sign:1] The address looks like paypal.com.');
  });

  it('keeps cited points and drops verdicts, uncited points and judging checks', async () => {
    const out = await investigatePage({
      provider: fake(
        JSON.stringify({
          summary: 'This is a phishing site.',
          points: [
            { text: 'The address differs from paypal.com by one character.', citations: ['sign:1'] },
            { text: 'This page is fake.', citations: ['sign:1'] },
            { text: 'The form wants your password.', citations: ['page:missing'] },
          ],
          checks: ['Type paypal.com yourself.', 'It is safe to continue.'],
          notStated: ['Who runs this page.'],
        }),
      ),
      model: 'm',
      host: 'paypa1.com',
      passages: investigatePassages(signs, doc),
    });
    expect(out).toEqual({
      status: 'explained',
      summary: '',
      points: [{ text: 'The address differs from paypal.com by one character.', citations: ['sign:1'] }],
      checks: ['Type paypal.com yourself.'],
      notStated: ['Who runs this page.'],
    });
  });

  it('needs at least one sign, and reports unreadable replies', async () => {
    const base = { model: 'm', host: 'x.com', passages: investigatePassages(signs, null) };
    expect((await investigatePage({ ...base, passages: [], provider: fake('{}') })).status).toBe('no_support');
    expect((await investigatePage({ ...base, provider: fake('nope') })).status).toBe('invalid_output');
  });
});
