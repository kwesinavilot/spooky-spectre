import { beforeEach, describe, expect, it } from 'vitest';
import type { ExtractedDocument } from '@specter/core';
import { addConsent, deleteAll, saveSnapshot } from '../src/graveyard';
import { CHANGE_QUESTION, changeSections, isChangeQuestion, previousFor } from '../src/versions';

function doc(body: string, hash: string): ExtractedDocument {
  const heading = '5. Privacy and advertising';
  const text = `${heading}\n${body}`;
  return {
    url: 'https://streamly.example/terms',
    title: 'Streamly Terms',
    kind: 'terms_of_service',
    source: 'page',
    text,
    sections: [
      { id: 's-5', heading, level: 2, startOffset: 0, endOffset: text.length, anchor: { cssPath: 'h2', quote: { exact: heading, prefix: '', suffix: '' } } },
    ],
    documentHash: hash,
    completeness: 1,
    completenessReasons: [],
    extractedAt: '2026-10-31T09:00:00.000Z',
  };
}

const v1 = doc('We share aggregated viewing data with advertising partners.', 'h1');
const v2 = doc('We share viewing data with advertising partners and affiliated companies.', 'h2');

describe('revisiting a saved agreement (Spec 9 R5)', () => {
  beforeEach(async () => {
    await deleteAll();
  });

  it('finds nothing when the agreement was never saved, or the text is the same', async () => {
    expect(await previousFor(v2)).toBeNull();
    await saveSnapshot({ doc: v2, findings: [], analysis: 'limited' });
    expect(await previousFor(v2)).toBeNull();
  });

  it('compares the new text with the saved one, and knows only a recorded acceptance', async () => {
    const saved = await saveSnapshot({ doc: v1, findings: [], analysis: 'limited' });
    const first = await previousFor(v2);
    expect(first?.comparison.counts.changed).toBe(1);
    expect(first?.before.documentHash).toBe('h1');
    expect(first?.accepted).toBeNull();

    await addConsent({
      site: 'streamly.example',
      subject: 'agreement',
      choice: 'accepted',
      provenance: 'user_confirmed',
      agreementId: saved.agreement.id,
      versionId: saved.version.id,
    });
    expect((await previousFor(v2))?.accepted?.choice).toBe('accepted');
  });
});

describe('asking about changes (Spec 9 R6)', () => {
  beforeEach(async () => {
    await deleteAll();
  });

  it('recognises questions about change', () => {
    expect(isChangeQuestion(CHANGE_QUESTION)).toBe(true);
    expect(isChangeQuestion('Is this different from before?')).toBe(true);
    expect(isChangeQuestion('How do I cancel?')).toBe(false);
    expect(isChangeQuestion('Can I cancel before the trial ends?')).toBe(false);
  });

  it('sends the old and new passage of each change, labelled, within the budget', async () => {
    await saveSnapshot({ doc: v1, findings: [], analysis: 'limited' });
    const previous = (await previousFor(v2))!;
    const sections = changeSections(previous, 10_000);
    expect(sections.map((s) => s.id)).toEqual(['was:s-5', 'now:s-5']);
    expect(sections[0]!.heading).toMatch(/^Saved .+: 5\. Privacy and advertising$/);
    expect(sections[0]!.text).toContain('aggregated');
    expect(sections[1]!.heading).toBe('Now: 5. Privacy and advertising');
    expect(changeSections(previous, 20).map((s) => s.id)).toEqual(['was:s-5']);
  });
});
