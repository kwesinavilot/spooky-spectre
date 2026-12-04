import type { ExtractedDocument } from '../schema';

/** Upper bound on the agreement text sent for one question (characters). */
export const ASK_MAX_CHARS = 12000;
/** Upper bound on sections per question, so the reply stays focused. */
export const ASK_MAX_SECTIONS = 8;

export interface RetrievedSection {
  id: string;
  heading: string;
  text: string;
}

const STOP = new Set([
  'the', 'and', 'for', 'you', 'your', 'with', 'this', 'that', 'what', 'when', 'can', 'does', 'from',
  'are', 'how', 'who', 'its', 'but', 'not', 'any', 'all', 'about', 'will', 'have', 'has', 'into', 'our',
  'they', 'them', 'their', 'was', 'were', 'is', 'it', 'of', 'to', 'in', 'on', 'or', 'a', 'an', 'be', 'by',
  'if', 'at', 'as', 'do', 'me', 'my', 'i', 'does', 'there', 'which', 'would', 'should', 'after', 'before',
]);

/** Lower-case words from a question, without common filler words. */
export function questionTerms(question: string): string[] {
  const words = question.toLowerCase().match(/[a-z][a-z'-]+/g) ?? [];
  // Match word stems, so "renews" and "renewal" both hit "renew".
  const stems = words.filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|s)$/, ''));
  return [...new Set(stems.filter((s) => s.length >= 3))];
}

function score(text: string, terms: string[]): number {
  const words = text.toLowerCase().match(/[a-z][a-z'-]+/g) ?? [];
  let hits = 0;
  for (const w of words) {
    for (const t of terms) {
      if (w.startsWith(t)) {
        hits++;
        break;
      }
    }
  }
  return hits;
}

const STEP = 300;

/**
 * The `size`-character slice of `text` that holds the most question words, widened to word boundaries.
 * Used when a section is longer than the budget, so a clause deep in a long policy is still sent.
 */
export function bestWindow(text: string, terms: string[], size: number): string {
  if (text.length <= size) return text;
  let best = 0;
  let bestScore = -1;
  for (let start = 0; start < text.length; start += STEP) {
    const s = score(text.slice(start, start + size), terms);
    if (s > bestScore) {
      bestScore = s;
      best = start;
    }
    if (start + size >= text.length) break;
  }
  let start = Math.min(best, text.length - size);
  let end = start + size;
  // Do not start or end mid-word.
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space >= 0 && space < start + 40) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end);
    if (space > end - 40) end = space;
  }
  return text.slice(start, end);
}

/**
 * Sections around one passage, for "Explain" on a finding: the section that holds it, cut around the
 * passage when long. Empty when the section is not in the document.
 */
export function sectionAround(
  doc: Pick<ExtractedDocument, 'text' | 'sections'>,
  sectionId: string,
  quote: string,
  maxChars = ASK_MAX_CHARS,
): RetrievedSection[] {
  const s = doc.sections.find((x) => x.id === sectionId);
  if (!s) return [];
  const full = doc.text.slice(s.startOffset, s.endOffset);
  if (full.length <= maxChars) return [{ id: s.id, heading: s.heading, text: full }];
  const at = quote ? full.indexOf(quote) : -1;
  if (at < 0) return [{ id: s.id, heading: s.heading, text: bestWindow(full, questionTerms(quote), maxChars) }];
  const start = Math.max(0, Math.min(at - Math.floor((maxChars - quote.length) / 2), full.length - maxChars));
  return [{ id: s.id, heading: s.heading, text: full.slice(start, start + maxChars) }];
}

/** An earlier turn of the conversation, as retrieval needs it. */
export interface PriorTurn {
  question: string;
  /** Section ids the answer cited. */
  citations: string[];
}

/**
 * Sections for one turn of a conversation. A follow-up such as "why?" or "and if I cancel early?"
 * has few words of its own, so:
 * 1. the question alone, when its words match the agreement;
 * 2. otherwise the question plus the previous question;
 * 3. otherwise the sections the previous answer cited.
 * Returns none when nothing matches; the question can then only get a general answer.
 */
export function retrieveForTurn(
  doc: Pick<ExtractedDocument, 'text' | 'sections'>,
  question: string,
  prior: PriorTurn[],
  maxChars = ASK_MAX_CHARS,
  maxSections = ASK_MAX_SECTIONS,
): RetrievedSection[] {
  const direct = retrieveSections(doc, question, maxChars, maxSections);
  if (direct.length > 0) return direct;
  const last = prior[prior.length - 1];
  if (!last) return [];
  const joined = retrieveSections(doc, `${question} ${last.question}`, maxChars, maxSections);
  if (joined.length > 0) return joined;

  const wanted = new Set(last.citations);
  const out: RetrievedSection[] = [];
  let size = 0;
  for (const s of doc.sections) {
    if (!wanted.has(s.id) || out.length >= maxSections) continue;
    const remaining = maxChars - size;
    if (remaining <= 0) break;
    const full = doc.text.slice(s.startOffset, s.endOffset);
    const text = full.length > remaining ? full.slice(0, remaining) : full;
    size += text.length;
    out.push({ id: s.id, heading: s.heading, text });
  }
  return out;
}

/**
 * Picks the sections of an agreement that are most likely to answer a question.
 * Pure and deterministic. Returns sections in document order. Returns none
 * when no word of the question appears in the agreement, so nothing is sent
 * to a model for a question the text cannot answer.
 */
export function retrieveSections(
  doc: Pick<ExtractedDocument, 'text' | 'sections'>,
  question: string,
  maxChars = ASK_MAX_CHARS,
  maxSections = ASK_MAX_SECTIONS,
): RetrievedSection[] {
  const terms = questionTerms(question);
  if (terms.length === 0) return [];

  const ranked = doc.sections
    .map((s, index) => {
      const text = doc.text.slice(s.startOffset, s.endOffset);
      return { index, section: s, text, hits: score(`${s.heading} ${text}`, terms) };
    })
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.index - b.index);

  const chosen: { index: number; out: RetrievedSection }[] = [];
  let size = 0;
  for (const r of ranked) {
    if (chosen.length >= maxSections) break;
    const remaining = maxChars - size;
    if (remaining <= 0) break;
    // A long section is cut to the remaining budget around the part that matches best, not from its start.
    const text = r.text.length > remaining ? bestWindow(r.text, terms, remaining) : r.text;
    size += text.length;
    chosen.push({ index: r.index, out: { id: r.section.id, heading: r.section.heading, text } });
  }
  return chosen.sort((a, b) => a.index - b.index).map((c) => c.out);
}
