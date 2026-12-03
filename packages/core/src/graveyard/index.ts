import type {
  AgreementKind,
  ClauseFinding,
  ConsentChoice,
  ConsentRecord,
  ExtractedDocument,
  SavedAgreement,
  SavedVersion,
} from '../schema';
import { questionTerms } from '../ask/retrieve';

/**
 * The Graveyard's pure rules (Spec 8): what counts as the same agreement, when a save makes a new version,
 * how saved records are searched, and the wording of destructive confirms. No storage here.
 */

/** Host in lower case, without "www.". Empty when the address cannot be read. */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Origin and path, without query, hash or trailing slash. */
export function addressOf(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, '');
    return `${u.protocol}//${u.hostname.toLowerCase().replace(/^www\./, '')}${path}`;
  } catch {
    return url.split(/[?#]/)[0] ?? url;
  }
}

/** One agreement is one address and kind: the same terms page saved twice is one agreement. */
export function agreementIdFor(url: string, kind: AgreementKind): string {
  return `${addressOf(url)}#${kind}`;
}

export interface SaveInput {
  doc: ExtractedDocument;
  /** Verified findings of the analysis being saved. Empty when no AI ran. */
  findings: ClauseFinding[];
  analysis: 'ai' | 'limited';
  existing: SavedAgreement | null;
  latest: SavedVersion | null;
  /** ISO time of the save. */
  now: string;
  /** Id for a new version. */
  newVersionId: string;
}

export type SavePlan =
  /** Same text as the latest version, nothing new to keep. */
  | { status: 'unchanged'; agreement: SavedAgreement; version: SavedVersion }
  /** Same text, but this analysis has AI findings and the saved one did not: the findings are filled in. */
  | { status: 'updated'; agreement: SavedAgreement; version: SavedVersion }
  /** A new agreement, or a new version of a saved one. */
  | { status: 'saved'; agreement: SavedAgreement; version: SavedVersion; firstSave: boolean };

/** Decides what a Save snapshot writes (Spec 8 R1.3, R1.4). */
export function planSave(input: SaveInput): SavePlan {
  const { doc, existing, latest, now } = input;
  const verified = input.findings.filter((f) => f.verified);

  if (existing && latest && latest.documentHash === doc.documentHash) {
    if (latest.analysis === 'limited' && input.analysis === 'ai') {
      const version: SavedVersion = { ...latest, findings: verified, analysis: 'ai' };
      return { status: 'updated', agreement: { ...existing, lastSavedAt: now }, version };
    }
    return { status: 'unchanged', agreement: existing, version: latest };
  }

  const agreementId = existing?.id ?? agreementIdFor(doc.url, doc.kind);
  const version: SavedVersion = {
    id: input.newVersionId,
    agreementId,
    savedAt: now,
    documentHash: doc.documentHash,
    title: doc.title,
    url: addressOf(doc.url),
    kind: doc.kind,
    source: doc.source,
    text: doc.text,
    sections: doc.sections,
    completeness: doc.completeness,
    completenessReasons: doc.completenessReasons,
    findings: verified,
    analysis: input.analysis,
    extractedAt: doc.extractedAt,
  };
  const agreement: SavedAgreement = existing
    ? {
        ...existing,
        title: doc.title || existing.title,
        lastSavedAt: now,
        latestVersionId: version.id,
        versionCount: existing.versionCount + 1,
      }
    : {
        id: agreementId,
        domain: domainOf(doc.url) || 'unknown',
        url: addressOf(doc.url),
        kind: doc.kind,
        title: doc.title,
        firstSavedAt: now,
        lastSavedAt: now,
        latestVersionId: version.id,
        versionCount: 1,
      };
  return { status: 'saved', agreement, version, firstSave: existing === null };
}

/* ---------------------------------------------------------------- search */

export interface GraveyardData {
  agreements: SavedAgreement[];
  /** The latest version of each agreement; older versions are not searched. */
  latest: SavedVersion[];
  consents: ConsentRecord[];
}

export type SearchHit =
  | { type: 'agreement'; id: string; score: number; snippet: string }
  | { type: 'consent'; id: string; score: number; snippet: string };

const SNIPPET_CHARS = 160;

function countHits(text: string, terms: string[]): number {
  const words = text.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? [];
  let hits = 0;
  for (const w of words) if (terms.some((t) => w.startsWith(t))) hits++;
  return hits;
}

/** The first sentence of `text` that holds a search word, shortened. Plain text. */
export function snippetFor(text: string, terms: string[]): string {
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const hit = sentences.find((s) => countHits(s, terms) > 0) ?? '';
  return hit.length > SNIPPET_CHARS ? `${hit.slice(0, SNIPPET_CHARS - 1).trimEnd()}…` : hit;
}

/** Search words: the Ask stemmer, plus short words such as domain names it drops. */
function searchTerms(query: string): string[] {
  const words = query.toLowerCase().match(/[a-z0-9][a-z0-9.-]*/g) ?? [];
  const extra = words.filter((w) => w.length >= 2 && w.length < 4).map((w) => w.replace(/\.$/, ''));
  return [...new Set([...questionTerms(query), ...extra])];
}

/**
 * Searches only what is saved (Spec 8 R3.5). Title and domain count most, then finding summaries, then
 * the text and consent fields. Best first.
 */
export function searchGraveyard(query: string, data: GraveyardData): SearchHit[] {
  const terms = searchTerms(query);
  if (terms.length === 0) return [];
  const latestById = new Map(data.latest.map((v) => [v.agreementId, v]));
  const hits: SearchHit[] = [];

  for (const a of data.agreements) {
    const v = latestById.get(a.id);
    const head = countHits(`${a.title} ${a.domain}`, terms) * 3;
    const summaries = (v?.findings ?? []).map((f) => `${f.summary} ${f.implication}`).join(' ');
    const findingHits = countHits(summaries, terms) * 2;
    const textHits = v ? countHits(v.text, terms) : 0;
    const score = head + findingHits + textHits;
    if (score === 0) continue;
    const snippet = findingHits > 0 ? snippetFor(summaries, terms) : v ? snippetFor(v.text, terms) : '';
    hits.push({ type: 'agreement', id: a.id, score, snippet });
  }

  for (const c of data.consents) {
    const fields = `${c.domain} ${c.choice} ${c.subject} ${c.note ?? ''} ${c.controlLabel ?? ''}`;
    const score = countHits(fields, terms);
    if (score === 0) continue;
    hits.push({ type: 'consent', id: c.id, score, snippet: c.note ? snippetFor(c.note, terms) || c.note : '' });
  }

  return hits.sort((x, y) => y.score - x.score);
}

/* ---------------------------------------------------------------- wording */

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The Delete all confirm, naming the amounts (design steering §11). */
export function deleteAllSummary(counts: {
  agreements: number;
  versions: number;
  consents: number;
  reminders?: number;
}): string {
  const parts: string[] = [];
  if (counts.agreements > 0) {
    const extra = counts.versions > counts.agreements ? ` (${plural(counts.versions, 'version', 'versions')})` : '';
    parts.push(`${plural(counts.agreements, 'saved agreement', 'saved agreements')}${extra}`);
  }
  if (counts.consents > 0) parts.push(plural(counts.consents, 'consent record', 'consent records'));
  if ((counts.reminders ?? 0) > 0) parts.push(plural(counts.reminders!, 'reminder', 'reminders'));
  if (parts.length === 0) return 'Nothing is saved.';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `Delete all ${list}?`;
}

const CHOICE_WORDS: Record<ConsentChoice, { cookies: string; agreement: string }> = {
  accepted: { cookies: 'Accepted all cookies', agreement: 'Accepted the agreement' },
  rejected: { cookies: 'Rejected optional cookies', agreement: 'Declined the agreement' },
  customized: { cookies: 'Chose some cookies', agreement: 'Accepted with changes' },
  unknown: { cookies: 'Cookie choice not known', agreement: 'Choice not known' },
};

/** "Accepted all cookies on example.com". */
export function consentLabel(choice: ConsentChoice, subject: ConsentRecord['subject'], domain: string): string {
  return `${CHOICE_WORDS[choice][subject]} on ${domain}`;
}

/** "1.2 MB". Rounded for display; the estimate is approximate anyway. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}
