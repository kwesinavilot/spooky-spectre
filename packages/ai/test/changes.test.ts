import { describe, expect, it } from 'vitest';
import type { SectionChange } from '@specter/core';
import { buildChangesPrompt, changePassages, explainChanges, type ChatProvider } from '../src';

const change: SectionChange = {
  status: 'changed',
  before: { id: 's-5', heading: '5. Privacy and advertising', text: 'We share aggregated viewing data with advertising partners.' },
  after: { id: 's-5', heading: '5. Privacy and advertising', text: 'We share viewing data with advertising partners and affiliated companies.' },
  parts: [],
  changedWords: 4,
};
const added: SectionChange = {
  status: 'added',
  before: null,
  after: { id: 's-9', heading: '9. Arbitration', text: 'Disputes go to arbitration.' },
  parts: [],
  changedWords: 4,
};

const fake = (reply: string): ChatProvider => ({ id: 'openai', complete: async () => reply });
const labels = { before: 'saved 1 Oct 2026', after: 'saved 31 Oct 2026' };

describe('Explain changes (Spec 9 R3)', () => {
  it('sends old and new passages, labelled, within the budget', () => {
    const passages = changePassages([change, added]);
    expect(passages.map((p) => p.id)).toEqual(['old:s-5', 'new:s-5', 'new:s-9']);
    const prompt = buildChangesPrompt(passages, labels);
    expect(prompt).toContain('[old:s-5] 5. Privacy and advertising (saved 1 Oct 2026)');
    expect(prompt).toContain('[new:s-9] 9. Arbitration (saved 31 Oct 2026)');
    expect(changePassages([change, added], 70).map((p) => p.id)).toEqual(['old:s-5', 'new:s-5']);
  });

  it('keeps points with a valid citation and drops the rest', async () => {
    const out = await explainChanges({
      provider: fake(
        JSON.stringify({
          summary: 'Viewing data is no longer aggregated and goes to more companies.',
          points: [
            { text: '"aggregated" was removed.', citations: ['old:s-5', 'new:s-5'] },
            { text: 'Prices went up.', citations: ['new:s-99'] },
          ],
          notStated: ['Which affiliated companies.'],
        }),
      ),
      model: 'm',
      passages: changePassages([change]),
      labels,
    });
    expect(out).toEqual({
      status: 'explained',
      summary: 'Viewing data is no longer aggregated and goes to more companies.',
      points: [{ text: '"aggregated" was removed.', citations: ['old:s-5', 'new:s-5'] }],
      notStated: ['Which affiliated companies.'],
    });
  });

  it('shows nothing when no point is supported, and reports invalid output', async () => {
    const base = { model: 'm', passages: changePassages([change]), labels };
    const unsupported = JSON.stringify({ summary: 'x', points: [{ text: 'y', citations: ['z'] }] });
    expect((await explainChanges({ ...base, provider: fake(unsupported) })).status).toBe('no_support');
    expect((await explainChanges({ ...base, provider: fake('not json') })).status).toBe('invalid_output');
    expect((await explainChanges({ ...base, passages: [], provider: fake(unsupported) })).status).toBe('no_support');
  });
});
