import { beforeEach, describe, expect, it } from 'vitest';
import { GraveyardExport, type ClauseFinding, type ExtractedDocument } from '@specter/core';
import {
  addConsent,
  agreementsForDomain,
  consentsForAgreement,
  counts,
  deleteAgreement,
  deleteAll,
  exportAll,
  exportFileName,
  listAgreements,
  listConsents,
  listVersions,
  onGraveyardChanged,
  saveSnapshot,
} from '../src/graveyard';

function doc(text: string, hash: string, url = 'https://streamly.example/terms'): ExtractedDocument {
  return {
    url,
    title: 'Streamly Terms',
    kind: 'terms_of_service',
    source: 'page',
    text,
    sections: [
      {
        id: 's-1',
        heading: 'Renewal',
        level: 2,
        startOffset: 0,
        endOffset: text.length,
        anchor: { cssPath: 'h2', quote: { exact: 'Renewal', prefix: '', suffix: '' } },
      },
    ],
    documentHash: hash,
    completeness: 1,
    completenessReasons: [],
    extractedAt: '2026-10-31T09:00:00.000Z',
  };
}

const finding: ClauseFinding = {
  id: 'f1',
  category: 'billing',
  summary: 'Renews monthly',
  implication: 'You pay until you cancel.',
  evidence: { sectionId: 's-1', exactQuote: 'renews', startOffset: 5, endOffset: 11 },
  concern: 'high',
  confidence: 0.9,
  conditions: [],
  notStated: [],
  suggestedQuestions: [],
  effect: 'possession',
  verified: true,
};

describe('the Graveyard store (Spec 8)', () => {
  beforeEach(async () => {
    await deleteAll();
  });

  it('saves a snapshot, then reports an unchanged save, then adds a version when the text changes', async () => {
    const first = await saveSnapshot(
      { doc: doc('Plan renews monthly.', 'h1'), findings: [finding], analysis: 'ai' },
      new Date('2026-10-31T00:00:00.000Z'),
    );
    expect(first.status).toBe('saved');

    const again = await saveSnapshot(
      { doc: doc('Plan renews monthly.', 'h1'), findings: [finding], analysis: 'ai' },
      new Date('2026-10-31T06:00:00.000Z'),
    );
    expect(again.status).toBe('unchanged');

    const changed = await saveSnapshot(
      { doc: doc('Plan renews yearly.', 'h2', 'https://www.streamly.example/terms/?ref=x'), findings: [], analysis: 'limited' },
      new Date('2026-11-01T00:00:00.000Z'),
    );
    expect(changed.status).toBe('saved');

    const agreements = await listAgreements();
    expect(agreements).toHaveLength(1);
    expect(agreements[0]).toMatchObject({ domain: 'streamly.example', versionCount: 2 });
    const versions = await listVersions(agreements[0]!.id);
    expect(versions.map((v) => v.documentHash)).toEqual(['h2', 'h1']);
    expect(await agreementsForDomain('streamly.example')).toHaveLength(1);
    expect(await counts()).toEqual({ agreements: 1, versions: 2, consents: 0, reminders: 0 });
  });

  it('keeps consent records in their own ledger, and keeps them when the agreement is deleted', async () => {
    const saved = await saveSnapshot({ doc: doc('Plan renews monthly.', 'h1'), findings: [finding], analysis: 'ai' });
    const id = saved.agreement.id;
    await addConsent({
      site: 'https://www.streamly.example/signup',
      subject: 'agreement',
      choice: 'accepted',
      provenance: 'user_confirmed',
      note: '  Started the trial  ',
      agreementId: id,
      versionId: saved.version.id,
    });
    await addConsent({ site: 'gazette.example', subject: 'cookies', choice: 'rejected', provenance: 'observed_click', controlLabel: 'Reject all' });

    const ledger = await listConsents();
    expect(ledger).toHaveLength(2);
    expect(ledger.find((c) => c.subject === 'agreement')).toMatchObject({ domain: 'streamly.example', note: 'Started the trial' });
    expect(await consentsForAgreement(id)).toHaveLength(1);

    await deleteAgreement(id);
    expect(await listAgreements()).toEqual([]);
    expect(await counts()).toEqual({ agreements: 0, versions: 0, consents: 2, reminders: 0 });
    const kept = (await listConsents()).find((c) => c.subject === 'agreement');
    expect(kept?.agreementId).toBeUndefined();
  });

  it('exports everything saved as one valid file, and Delete all empties it', async () => {
    await saveSnapshot({ doc: doc('Plan renews monthly.', 'h1'), findings: [finding], analysis: 'ai' });
    await addConsent({ site: 'gazette.example', subject: 'cookies', choice: 'accepted', provenance: 'user_confirmed' });

    const file = await exportAll(new Date('2026-10-31T12:00:00.000Z'));
    expect(GraveyardExport.safeParse(file).success).toBe(true);
    expect(file.agreements).toHaveLength(1);
    expect(file.versions[0]!.findings).toHaveLength(1);
    expect(file.consents).toHaveLength(1);
    expect(JSON.stringify(file)).not.toMatch(/apiKey|specterPrefs/);
    expect(exportFileName(new Date('2026-10-31T12:00:00.000Z'))).toBe('specter-graveyard-2026-10-31.json');

    await deleteAll();
    expect(await counts()).toEqual({ agreements: 0, versions: 0, consents: 0, reminders: 0 });
  });

  it('tells the page that deleted a record, not only other pages, so its list updates at once', async () => {
    const saved = await saveSnapshot({ doc: doc('Plan renews monthly.', 'h1'), findings: [finding], analysis: 'ai' });
    let calls = 0;
    const stop = onGraveyardChanged(() => {
      calls += 1;
    });
    await deleteAgreement(saved.agreement.id);
    expect(calls).toBe(1);
    stop();
    await deleteAll();
    expect(calls).toBe(1);
  });
});
