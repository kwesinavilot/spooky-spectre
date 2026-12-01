import { describe, expect, it } from 'vitest';
import {
  agreementIdFor,
  choiceForControlRole,
  consentLabel,
  deleteAllSummary,
  domainOf,
  formatBytes,
  planSave,
  searchGraveyard,
  type ClauseFinding,
  type ConsentRecord,
  type ExtractedDocument,
  SavedAgreement,
  SavedVersion,
} from '../../src';

const T0 = '2026-10-01T10:00:00.000Z';
const T1 = '2026-10-31T10:00:00.000Z';

function doc(text: string, hash: string): ExtractedDocument {
  return {
    url: 'https://www.Streamly.example/terms/?ref=signup#renewal',
    title: 'Streamly Terms',
    kind: 'terms_of_service',
    source: 'page',
    text,
    sections: [
      {
        id: 's-1',
        heading: '4.2 Subscription and renewal',
        level: 3,
        startOffset: 0,
        endOffset: text.length,
        anchor: { cssPath: 'h3', quote: { exact: '4.2', prefix: '', suffix: '' } },
      },
    ],
    documentHash: hash,
    completeness: 1,
    completenessReasons: [],
    extractedAt: T0,
  };
}

const finding = (verified: boolean): ClauseFinding => ({
  id: 'f1',
  category: 'billing',
  summary: 'Your subscription renews every month',
  implication: 'You are charged until you cancel.',
  evidence: { sectionId: 's-1', exactQuote: 'renews', startOffset: 18, endOffset: 24 },
  concern: 'high',
  confidence: 0.9,
  conditions: [],
  notStated: [],
  suggestedQuestions: [],
  effect: 'possession',
  verified,
});

describe('which saves are the same agreement', () => {
  it('ignores www, case, query, hash and trailing slash', () => {
    expect(domainOf('https://www.Streamly.example/terms/')).toBe('streamly.example');
    expect(agreementIdFor('https://www.Streamly.example/terms/?a=1#x', 'terms_of_service')).toBe(
      agreementIdFor('https://streamly.example/terms', 'terms_of_service'),
    );
    expect(agreementIdFor('https://streamly.example/terms', 'privacy_policy')).not.toBe(
      agreementIdFor('https://streamly.example/terms', 'terms_of_service'),
    );
  });
});

describe('planSave', () => {
  const first = planSave({
    doc: doc('Your subscription renews monthly.', 'h1'),
    findings: [finding(true), { ...finding(false), id: 'f2' }],
    analysis: 'ai',
    existing: null,
    latest: null,
    now: T0,
    newVersionId: 'v1',
  });

  it('creates an agreement and its first version, keeping verified findings only', () => {
    expect(first.status).toBe('saved');
    if (first.status !== 'saved') return;
    expect(first.firstSave).toBe(true);
    expect(SavedAgreement.safeParse(first.agreement).success).toBe(true);
    expect(SavedVersion.safeParse(first.version).success).toBe(true);
    expect(first.agreement).toMatchObject({ domain: 'streamly.example', versionCount: 1, latestVersionId: 'v1' });
    expect(first.version.url).toBe('https://streamly.example/terms');
    expect(first.version.findings.map((f) => f.id)).toEqual(['f1']);
  });

  it('adds nothing when the text is the same', () => {
    if (first.status !== 'saved') throw new Error('setup');
    const again = planSave({
      doc: doc('Your subscription renews monthly.', 'h1'),
      findings: [finding(true)],
      analysis: 'ai',
      existing: first.agreement,
      latest: first.version,
      now: T1,
      newVersionId: 'v2',
    });
    expect(again.status).toBe('unchanged');
    expect(again.version.id).toBe('v1');
  });

  it('fills in AI findings on a version first saved without them', () => {
    const limited = planSave({
      doc: doc('Your subscription renews monthly.', 'h1'),
      findings: [],
      analysis: 'limited',
      existing: null,
      latest: null,
      now: T0,
      newVersionId: 'v1',
    });
    if (limited.status !== 'saved') throw new Error('setup');
    const ai = planSave({
      doc: doc('Your subscription renews monthly.', 'h1'),
      findings: [finding(true)],
      analysis: 'ai',
      existing: limited.agreement,
      latest: limited.version,
      now: T1,
      newVersionId: 'v2',
    });
    expect(ai.status).toBe('updated');
    expect(ai.version).toMatchObject({ id: 'v1', analysis: 'ai' });
    expect(ai.version.findings).toHaveLength(1);
  });

  it('adds a version when the text changed', () => {
    if (first.status !== 'saved') throw new Error('setup');
    const next = planSave({
      doc: doc('Your subscription renews yearly.', 'h2'),
      findings: [],
      analysis: 'limited',
      existing: first.agreement,
      latest: first.version,
      now: T1,
      newVersionId: 'v2',
    });
    expect(next.status).toBe('saved');
    if (next.status !== 'saved') return;
    expect(next.firstSave).toBe(false);
    expect(next.agreement).toMatchObject({ versionCount: 2, latestVersionId: 'v2', firstSavedAt: T0, lastSavedAt: T1 });
    expect(next.version.agreementId).toBe(first.agreement.id);
  });
});

describe('searchGraveyard', () => {
  const saved = planSave({
    doc: doc('Your subscription renews monthly. Disputes go to arbitration.', 'h1'),
    findings: [finding(true)],
    analysis: 'ai',
    existing: null,
    latest: null,
    now: T0,
    newVersionId: 'v1',
  });
  if (saved.status !== 'saved') throw new Error('setup');
  const consent: ConsentRecord = {
    id: 'c1',
    domain: 'gazette.example',
    recordedAt: T1,
    subject: 'cookies',
    choice: 'rejected',
    provenance: 'observed_click',
    controlLabel: 'Reject all',
  };
  const data = { agreements: [saved.agreement], latest: [saved.version], consents: [consent] };

  it('finds an agreement by a word in its findings, with a snippet', () => {
    const hits = searchGraveyard('renews', data);
    expect(hits[0]).toMatchObject({ type: 'agreement', id: saved.agreement.id });
    expect(hits[0]!.snippet).toContain('renews');
  });

  it('finds an agreement by its text and a consent record by its domain', () => {
    expect(searchGraveyard('arbitration', data).map((h) => h.type)).toEqual(['agreement']);
    expect(searchGraveyard('gazette', data)).toEqual([{ type: 'consent', id: 'c1', score: 1, snippet: '' }]);
  });

  it('finds nothing for words that are not saved, and nothing for an empty query', () => {
    expect(searchGraveyard('refund', data)).toEqual([]);
    expect(searchGraveyard('  ', data)).toEqual([]);
  });
});

describe('wording', () => {
  it('names the amounts in the Delete all confirm', () => {
    expect(deleteAllSummary({ agreements: 3, versions: 3, consents: 2 })).toBe(
      'Delete all 3 saved agreements and 2 consent records?',
    );
    expect(deleteAllSummary({ agreements: 1, versions: 2, consents: 0 })).toBe(
      'Delete all 1 saved agreement (2 versions)?',
    );
    expect(deleteAllSummary({ agreements: 0, versions: 0, consents: 1 })).toBe('Delete all 1 consent record?');
    expect(deleteAllSummary({ agreements: 0, versions: 0, consents: 0 })).toBe('Nothing is saved.');
  });

  it('labels consent choices and sizes', () => {
    expect(consentLabel('accepted', 'cookies', 'example.com')).toBe('Accepted all cookies on example.com');
    expect(consentLabel('rejected', 'cookies', 'example.com')).toBe('Rejected optional cookies on example.com');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('turns only accept and reject controls into a choice', () => {
    expect(choiceForControlRole('accept_all')).toBe('accepted');
    expect(choiceForControlRole('reject_optional')).toBe('rejected');
    expect(choiceForControlRole('manage')).toBeNull();
    expect(choiceForControlRole('other')).toBeNull();
    expect(choiceForControlRole(null)).toBeNull();
  });
});
