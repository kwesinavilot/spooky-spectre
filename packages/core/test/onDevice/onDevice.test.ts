import { describe, expect, it } from 'vitest';
import { ruleFindings, validateFinding } from '../../src';

function docOf(parts: [string, string][]) {
  let text = '';
  const sections = parts.map(([heading, body], i) => {
    const start = text.length;
    text += `${heading}\n${body}\n`;
    return { id: `s-${i + 1}`, heading, startOffset: start, endOffset: text.length - 1 };
  });
  return { text, sections } as unknown as Parameters<typeof ruleFindings>[0];
}

const STREAMLY = docOf([
  ['4.1 Free trial', 'Your free trial lasts 14 days. You will not be charged during the trial.'],
  ['4.2 Subscription and renewal', 'After the trial ends, your subscription renews automatically at $14.99 per month until you cancel.'],
  ['4.3 Cancellation', 'To avoid being charged for the next month, you must cancel at least 24 hours before your renewal date.'],
  ['4.4 Refunds', 'Payments are non-refundable, including for partial months, except where a refund is required by law.'],
  ['5. Privacy', 'We share viewing data with advertising partners and affiliated companies to show you relevant ads.'],
  ['7. Disputes', 'Any dispute about these terms will be resolved by binding arbitration on an individual basis.'],
  ['9. Data', 'We do not sell your personal information to anyone.'],
]);

describe('on-device findings (Spec 15)', () => {
  const found = ruleFindings(STREAMLY);

  it('finds renewal, deadline, refunds and arbitration as high impact, sharing as medium', () => {
    const byTitle = Object.fromEntries(found.map((f) => [f.summary, f]));
    expect(byTitle['Renews automatically']).toMatchObject({ concern: 'high', effect: 'possession', source: 'rules' });
    expect(byTitle['Renews automatically']!.confidence).toBeGreaterThanOrEqual(0.9);
    expect(byTitle['You must cancel by a deadline']?.concern).toBe('high');
    expect(byTitle['Payments are not refunded']?.concern).toBe('high');
    expect(byTitle['Disputes go to arbitration, not court']?.concern).toBe('high');
    expect(byTitle['Your information is shared with other companies']?.concern).toBe('medium');
    // High first.
    const concerns = found.map((f) => f.concern);
    expect(concerns.indexOf('medium')).toBeGreaterThan(concerns.lastIndexOf('high'));
  });

  it('skips negated clauses, so "we do not sell" and "you will not be charged" raise nothing', () => {
    expect(found.some((f) => f.summary === 'Your information may be sold')).toBe(false);
    expect(found.some((f) => f.evidence.sectionId === 's-1')).toBe(false);
  });

  it('quotes every clause exactly, so each passes the same quote check as AI findings', () => {
    for (const f of found) {
      expect(STREAMLY.text.slice(f.evidence.startOffset, f.evidence.endOffset)).toBe(f.evidence.exactQuote);
    }
    for (const f of found) expect(validateFinding(f, STREAMLY).verified).toBe(true);
  });
});
