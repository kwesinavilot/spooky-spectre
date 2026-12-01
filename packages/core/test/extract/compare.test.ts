import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  compareVersions,
  diffWords,
  excerptParts,
  extractDocument,
  hasChanges,
  mostChanged,
  sectionKey,
  sideOf,
  type Comparable,
} from '../../src';
import { parse, readExample } from '../helpers';

const join = (parts: { kind: string; text: string }[], side: 'before' | 'after') =>
  parts.filter((p) => p.kind === 'same' || p.kind === (side === 'before' ? 'removed' : 'added')).map((p) => p.text).join('');

/** Builds a comparable version from [heading, body] pairs, the way extraction lays out sections. */
function version(sections: [string, string][]): Comparable {
  let text = '';
  const out: Comparable['sections'] = [];
  sections.forEach(([heading, body], i) => {
    if (i > 0) text += '\n';
    const start = text.length;
    text += `${heading}\n${body}`;
    out.push({ id: `s-${i}`, heading, startOffset: start, endOffset: text.length });
  });
  return { text, sections: out };
}

describe('diffWords (Spec 9 R1.2)', () => {
  it('marks removed and added words and rebuilds both sides exactly', () => {
    const before = 'We share aggregated viewing data with advertising partners to show you ads.';
    const after = 'We share viewing data with advertising partners and affiliated companies to show you ads.';
    const parts = diffWords(before, after);
    expect(parts.filter((p) => p.kind === 'removed').map((p) => p.text.trim())).toEqual(['aggregated']);
    expect(parts.filter((p) => p.kind === 'added').map((p) => p.text.trim())).toEqual(['and affiliated companies']);
    expect(join(parts, 'before')).toBe(before);
    expect(join(parts, 'after')).toBe(after);
  });

  it('keeps any two texts whole on both sides (property)', () => {
    const word = fc.constantFrom('renew', 'cancel', 'fee', 'month', 'data', 'share', 'we', 'you', '§4');
    const textArb = fc.array(word, { maxLength: 30 }).map((w) => w.join(' '));
    fc.assert(
      fc.property(textArb, textArb, (a, b) => {
        const parts = diffWords(a, b);
        return join(parts, 'before') === a && join(parts, 'after') === b;
      }),
      { numRuns: 200 },
    );
  });

  it('shortens long unchanged stretches around a change, never the change itself', () => {
    const long = 'word '.repeat(100);
    const parts = excerptParts([
      { kind: 'same', text: long },
      { kind: 'removed', text: 'aggregated ' },
      { kind: 'same', text: long },
    ], 20);
    expect(parts[0]!.text.startsWith('…')).toBe(true);
    expect(parts[0]!.text.length).toBeLessThanOrEqual(21);
    expect(parts[1]).toEqual({ kind: 'removed', text: 'aggregated ' });
    expect(parts[2]!.text.endsWith('…')).toBe(true);
    expect(sideOf(parts, 'after').some((p) => p.kind === 'removed')).toBe(false);
  });

  it('returns one same part for identical text', () => {
    expect(diffWords('Same text here.', 'Same text here.')).toEqual([{ kind: 'same', text: 'Same text here.' }]);
  });
});

describe('compareVersions (Spec 9 R1.1)', () => {
  it('pairs sections by heading, ignoring numbering and case', () => {
    expect(sectionKey('4.2 Subscription and Renewal')).toBe('subscription and renewal');
    expect(sectionKey('§ 4.2 Subscription and renewal')).toBe('subscription and renewal');
    expect(sectionKey('Section 7: Disputes')).toBe('disputes');
  });

  it('finds changed, added and removed sections in order', () => {
    const a = version([
      ['1. Trial', 'Your trial lasts 14 days.'],
      ['2. Renewal', 'It renews monthly.'],
      ['3. Refunds', 'No refunds.'],
    ]);
    const b = version([
      ['1. Trial', 'Your trial lasts 14 days.'],
      ['2. Renewal', 'It renews yearly.'],
      ['3. Arbitration', 'Disputes go to arbitration.'],
    ]);
    const c = compareVersions(a, b);
    expect(c.counts).toEqual({ changed: 1, added: 1, removed: 1, unchanged: 1 });
    expect(c.sections.map((s) => s.status)).toEqual(['changed', 'removed', 'added']);
    expect(mostChanged(c)?.after?.heading).toBe('2. Renewal');
    expect(hasChanges(compareVersions(a, a))).toBe(false);
  });
});

describe('the Streamly demo, v1 to v2', () => {
  it('finds one changed section: the privacy clause', async () => {
    const opts = { kind: 'terms_of_service' as const, source: 'page' as const, url: 'https://streamly.example/terms' };
    const v1 = await extractDocument(parse(readExample('streamly/terms-v1.html')), opts);
    const v2 = await extractDocument(parse(readExample('streamly/terms-v2.html')), opts);
    const c = compareVersions(v1, v2);
    expect(c.counts.changed).toBe(1);
    expect(c.counts.added + c.counts.removed).toBe(0);
    const change = mostChanged(c)!;
    expect(change.after?.heading).toContain('Privacy and advertising');
    const removed = change.parts.filter((p) => p.kind === 'removed').map((p) => p.text.trim());
    const added = change.parts.filter((p) => p.kind === 'added').map((p) => p.text.trim());
    expect(removed).toEqual(['aggregated']);
    expect(added).toEqual(['and affiliated companies']);
  });
});
