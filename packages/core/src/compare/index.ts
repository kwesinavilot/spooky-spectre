import type { Section } from '../schema';

/**
 * Version comparison (Spec 9). Pure and on the device: pairs the sections of two versions of an agreement
 * and diffs the words of each changed pair. Works on saved versions and on fresh extractions alike.
 */

export interface DiffPart {
  kind: 'same' | 'removed' | 'added';
  text: string;
}

export type Comparable = { text: string; sections: Pick<Section, 'id' | 'heading' | 'startOffset' | 'endOffset'>[] };

export interface SectionChange {
  status: 'changed' | 'added' | 'removed';
  /** Section in the older version (A), absent when added. */
  before: { id: string; heading: string; text: string } | null;
  /** Section in the newer version (B), absent when removed. */
  after: { id: string; heading: string; text: string } | null;
  /** Word diff of before against after. For added or removed sections, one part. */
  parts: DiffPart[];
  /** Words removed plus words added. */
  changedWords: number;
}

export interface Comparison {
  sections: SectionChange[];
  counts: { changed: number; added: number; removed: number; unchanged: number };
}

/** Words beyond which a section's middle is shown as one removal and one addition. */
export const DIFF_TOKEN_CAP = 1500;

/** Heading as a pairing key: "4.2 Subscription and Renewal" and "Subscription and renewal" match. */
export function sectionKey(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/^\s*(?:(?:section|article|clause|part)\s+)?(?:§\s*)?\d+(?:\.\d+)*[.):]?\s*/i, '')
    .replace(/^\s*§\s*/, '')
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Part {
  id: string;
  heading: string;
  text: string;
  key: string;
}

function partsOf(v: Comparable): Part[] {
  return v.sections.map((s) => ({
    id: s.id,
    heading: s.heading,
    text: v.text.slice(s.startOffset, s.endOffset),
    key: sectionKey(s.heading) || `#${s.id}`,
  }));
}

/** Longest common subsequence over keys. Returns index pairs, in order. */
function lcsPairs<T>(a: T[], b: T[], eq: (x: T, y: T) => boolean): [number, number][] {
  const n = a.length;
  const m = b.length;
  const table = new Uint32Array((n + 1) * (m + 1));
  const at = (i: number, j: number) => i * (m + 1) + j;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[at(i, j)] = eq(a[i]!, b[j]!)
        ? table[at(i + 1, j + 1)]! + 1
        : Math.max(table[at(i + 1, j)]!, table[at(i, j + 1)]!);
    }
  }
  const out: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (eq(a[i]!, b[j]!)) {
      out.push([i, j]);
      i++;
      j++;
    } else if (table[at(i + 1, j)]! >= table[at(i, j + 1)]!) i++;
    else j++;
  }
  return out;
}

/** Words and the whitespace between them, so joining the tokens gives the text back. */
function tokens(text: string): string[] {
  return text.match(/\s+|[^\s]+/g) ?? [];
}

function isWord(t: string): boolean {
  return /\S/.test(t);
}

function push(out: DiffPart[], kind: DiffPart['kind'], text: string): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (last && last.kind === kind) last.text += text;
  else out.push({ kind, text });
}

/** Word-level diff of two passages. Joining the `same` and `removed` parts gives `before`; `same` and `added`, `after`. */
export function diffWords(before: string, after: string): DiffPart[] {
  const a = tokens(before);
  const b = tokens(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const out: DiffPart[] = [];
  push(out, 'same', a.slice(0, start).join(''));
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);

  if (midA.length > DIFF_TOKEN_CAP || midB.length > DIFF_TOKEN_CAP) {
    push(out, 'removed', midA.join(''));
    push(out, 'added', midB.join(''));
  } else {
    const pairs = lcsPairs(midA, midB, (x, y) => x === y);
    let i = 0;
    let j = 0;
    for (const [pi, pj] of pairs) {
      push(out, 'removed', midA.slice(i, pi).join(''));
      push(out, 'added', midB.slice(j, pj).join(''));
      push(out, 'same', midA[pi]!);
      i = pi + 1;
      j = pj + 1;
    }
    push(out, 'removed', midA.slice(i).join(''));
    push(out, 'added', midB.slice(j).join(''));
  }
  push(out, 'same', a.slice(endA).join(''));
  return tidy(out);
}

/**
 * A lone space kept as "same" between two changes reads badly ("aggregated and affiliated" struck and
 * underlined word by word). Fold such whitespace into the change on both sides.
 */
function tidy(parts: DiffPart[]): DiffPart[] {
  // Whitespace between two changes belongs to both sides of the change.
  const out: DiffPart[] = [];
  parts.forEach((p, k) => {
    const prev = parts[k - 1];
    const next = parts[k + 1];
    if (p.kind === 'same' && !isWord(p.text) && prev && prev.kind !== 'same' && next && next.kind !== 'same') {
      out.push({ kind: 'removed', text: p.text }, { kind: 'added', text: p.text });
    } else out.push(p);
  });
  // Order within a change: removed before added, so it reads "old, then new".
  const ordered: DiffPart[] = [];
  let pending: DiffPart[] = [];
  const flush = () => {
    const removed = pending.filter((x) => x.kind === 'removed').map((x) => x.text).join('');
    const added = pending.filter((x) => x.kind === 'added').map((x) => x.text).join('');
    push(ordered, 'removed', removed);
    push(ordered, 'added', added);
    pending = [];
  };
  for (const p of out) {
    if (p.kind === 'same') {
      flush();
      push(ordered, 'same', p.text);
    } else pending.push(p);
  }
  flush();
  return ordered;
}

function wordCount(text: string): number {
  return tokens(text).filter(isWord).length;
}

/** Pairs sections by heading in order, then diffs each pair (Spec 9 R1). `a` is older, `b` newer. */
export function compareVersions(a: Comparable, b: Comparable): Comparison {
  const pa = partsOf(a);
  const pb = partsOf(b);
  const pairs = lcsPairs(pa, pb, (x, y) => x.key === y.key);
  const sections: SectionChange[] = [];
  let unchanged = 0;
  let i = 0;
  let j = 0;

  const flushGap = (toA: number, toB: number) => {
    for (; i < toA; i++) {
      const s = pa[i]!;
      sections.push({
        status: 'removed',
        before: { id: s.id, heading: s.heading, text: s.text },
        after: null,
        parts: s.text ? [{ kind: 'removed', text: s.text }] : [],
        changedWords: wordCount(s.text),
      });
    }
    for (; j < toB; j++) {
      const s = pb[j]!;
      sections.push({
        status: 'added',
        before: null,
        after: { id: s.id, heading: s.heading, text: s.text },
        parts: s.text ? [{ kind: 'added', text: s.text }] : [],
        changedWords: wordCount(s.text),
      });
    }
  };

  for (const [pi, pj] of pairs) {
    flushGap(pi, pj);
    const x = pa[pi]!;
    const y = pb[pj]!;
    i = pi + 1;
    j = pj + 1;
    if (x.text.replace(/\s+/g, ' ').trim() === y.text.replace(/\s+/g, ' ').trim()) {
      unchanged++;
      continue;
    }
    const parts = diffWords(x.text, y.text);
    sections.push({
      status: 'changed',
      before: { id: x.id, heading: x.heading, text: x.text },
      after: { id: y.id, heading: y.heading, text: y.text },
      parts,
      changedWords: parts.filter((p) => p.kind !== 'same').reduce((n, p) => n + wordCount(p.text), 0),
    });
  }
  flushGap(pa.length, pb.length);

  const count = (s: SectionChange['status']) => sections.filter((c) => c.status === s).length;
  return { sections, counts: { changed: count('changed'), added: count('added'), removed: count('removed'), unchanged } };
}

/** The changed section with the most changed words, or the first added or removed one. For Resurrection. */
export function mostChanged(c: Comparison): SectionChange | null {
  const changed = c.sections.filter((s) => s.status === 'changed');
  if (changed.length > 0) return changed.reduce((best, s) => (s.changedWords > best.changedWords ? s : best));
  return c.sections[0] ?? null;
}

/**
 * Shortens long unchanged stretches to `context` characters around each change, so a long section shows
 * the change and its surroundings. Changed parts are never cut.
 */
export function excerptParts(parts: DiffPart[], context = 120): DiffPart[] {
  return parts.map((p, k) => {
    if (p.kind !== 'same' || p.text.length <= context * 2 + 1) return p;
    const first = k === 0;
    const last = k === parts.length - 1;
    if (first) return { kind: 'same', text: `…${p.text.slice(-context).replace(/^\S*\s/, '')}` };
    if (last) return { kind: 'same', text: `${p.text.slice(0, context).replace(/\s\S*$/, '')}…` };
    const head = p.text.slice(0, context).replace(/\s\S*$/, '');
    const tail = p.text.slice(-context).replace(/^\S*\s/, '');
    return { kind: 'same', text: `${head} … ${tail}` };
  });
}

/** One side of a diff: the old text with its removals, or the new text with its additions. */
export function sideOf(parts: DiffPart[], side: 'before' | 'after'): DiffPart[] {
  const keep = side === 'before' ? 'removed' : 'added';
  return parts.filter((p) => p.kind === 'same' || p.kind === keep);
}

/** True when the comparison found any difference. */
export function hasChanges(c: Comparison): boolean {
  return c.sections.length > 0;
}
