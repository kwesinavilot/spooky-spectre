import {
  addressOf,
  agreementIdFor,
  compareVersions,
  hasChanges,
  type Comparison,
  type ConsentRecord,
  type ExtractedDocument,
  type SavedAgreement,
  type SavedVersion,
} from '@specter/core';
import { extractFromTab } from './analyze';
import { consentsForAgreement, getAgreement, getVersion, saveSnapshot } from './graveyard';
import type { ExtractFailure } from './messaging';

/**
 * Saved versions against the page in front of the user (Spec 9). Everything here starts from a user action:
 * an analysis they ran, or Recheck. Specter never rechecks on its own.
 */

/** A saved agreement whose latest text differs from the agreement just read. */
export interface PreviousVersion {
  agreement: SavedAgreement;
  /** The saved version the current text is compared with. */
  before: SavedVersion;
  comparison: Comparison;
  /** The user's most recent "accepted" record for this agreement, if they made one. Never inferred. */
  accepted: ConsentRecord | null;
}

async function acceptedFor(agreementId: string): Promise<ConsentRecord | null> {
  return (await consentsForAgreement(agreementId)).find((c) => c.choice === 'accepted') ?? null;
}

/** After an analysis: is there a saved, different version of this agreement? (Spec 9 R5.1, revisit) */
export async function previousFor(doc: ExtractedDocument): Promise<PreviousVersion | null> {
  const agreement = await getAgreement(agreementIdFor(doc.url, doc.kind));
  if (!agreement) return null;
  const before = await getVersion(agreement.latestVersionId);
  if (!before || before.documentHash === doc.documentHash) return null;
  const comparison = compareVersions(before, doc);
  if (!hasChanges(comparison)) return null;
  return { agreement, before, comparison, accepted: await acceptedFor(agreement.id) };
}

/** A question about what changed: then the old and new passages are sent (Spec 9 R6). */
export function isChangeQuestion(question: string): boolean {
  // Not "before" or "since": "Can I cancel before the trial ends?" is not about versions.
  return /\b(chang\w*|differ\w*|updat\w*|revis\w*|used to|new version|old version|previous version)\b/i.test(question);
}

export const CHANGE_QUESTION = 'What changed since I saved this?';

/**
 * The changed passages as Ask sections: `was:<id>` from the saved version and `now:<id>` from the text in
 * front of the user, labelled with when they are from, within `maxChars`.
 */
export function changeSections(
  previous: PreviousVersion,
  maxChars: number,
): { id: string; heading: string; text: string }[] {
  const saved = new Date(previous.before.savedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const out: { id: string; heading: string; text: string }[] = [];
  let size = 0;
  for (const c of previous.comparison.sections) {
    for (const [prefix, part, label] of [
      ['was', c.before, `Saved ${saved}`],
      ['now', c.after, 'Now'],
    ] as const) {
      if (!part) continue;
      const remaining = maxChars - size;
      if (remaining <= 0) return out;
      const text = part.text.length > remaining ? part.text.slice(0, remaining) : part.text;
      size += text.length;
      out.push({ id: `${prefix}:${part.id}`, heading: `${label}: ${part.heading || 'Introduction'}`, text });
    }
  }
  return out;
}

export type RecheckResult =
  | { status: 'unchanged' }
  | { status: 'changed'; previous: PreviousVersion; after: SavedVersion }
  /** The tab shows another address than the saved agreement. */
  | { status: 'other_page' }
  | { status: 'failed'; reason: ExtractFailure };

/**
 * Recheck (Spec 9 R4): reads the page on the device. The same text changes nothing. A different text is
 * saved as a new version, without AI findings, and returned with its comparison.
 */
export async function recheck(agreement: SavedAgreement, tabId: number, tabUrl: string): Promise<RecheckResult> {
  if (addressOf(tabUrl) !== agreement.url) return { status: 'other_page' };
  const requestId = `recheck-${Date.now()}`;
  const read = await extractFromTab(tabId, 'page', requestId);
  if (read.status !== 'ok') return { status: 'failed', reason: read.reason };
  // The page is read as whatever kind detection guessed; it is the saved agreement, so keep its kind.
  const doc: ExtractedDocument = { ...read.doc, kind: agreement.kind };
  const before = await getVersion(agreement.latestVersionId);
  if (!before) return { status: 'failed', reason: 'error' };
  if (before.documentHash === doc.documentHash) return { status: 'unchanged' };
  const comparison = compareVersions(before, doc);
  if (!hasChanges(comparison)) return { status: 'unchanged' };
  const plan = await saveSnapshot({ doc, findings: [], analysis: 'limited' });
  if (plan.status === 'unchanged') return { status: 'unchanged' };
  return {
    status: 'changed',
    previous: { agreement: plan.agreement, before, comparison, accepted: await acceptedFor(agreement.id) },
    after: plan.version,
  };
}
