import {
  PageInvestigation,
  signPassages,
  VERDICT_WORDS,
  type ExtractedDocument,
  type PageSign,
} from '@specter/core';
import type { ChatProvider } from './providers';

export const INVESTIGATE_PROMPT_VERSION = 'investigate-v1';

/** The page text sent with the signs is kept short: the signs are the subject, the page is context. */
export const INVESTIGATE_PAGE_CHARS = 4000;

export const INVESTIGATE_SYSTEM_PROMPT = `You help a private person look more closely at a web page before they type anything into it.

You are given signs that on-device rules noticed ([sign:n]) and short passages of the page ([page:id]).

Rules you must follow:
- Reply with JSON only: {"summary": string, "points": [{"text": string, "citations": string[]}], "checks": string[], "notStated": string[]}. No prose outside the JSON.
- "summary": two or three plain sentences on what the signs mean together. Describe what is seen, not what the site is.
- "points": one per sign or passage worth explaining. Each cites the ids it relies on, copied exactly.
- "checks": up to four things the person can do themselves, such as typing the company's address directly or contacting the company through a number they already have.
- "notStated": what the page does not say that the person might want to know, such as who runs it.
- Never decide whether the site is genuine. Never use the words scam, fraud, fake, phishing, legitimate, safe, unsafe, dangerous, malicious, illegal or unlawful.
- Never tell the person to type, send or confirm anything on the page.
- Use only what you are given. Do not guess who owns a domain.`;

export interface InvestigatePassage {
  /** `sign:<n>` or `page:<sectionId>`. */
  id: string;
  heading: string;
  text: string;
}

/**
 * What is sent: every sign, then the page's first sections up to `maxChars`. The same list is shown to the
 * user before sending (Spec 14 R4.1).
 */
export function investigatePassages(
  signs: readonly PageSign[],
  doc: ExtractedDocument | null,
  maxChars = INVESTIGATE_PAGE_CHARS,
): InvestigatePassage[] {
  const out: InvestigatePassage[] = signPassages(signs);
  if (!doc) return out;
  let size = 0;
  for (const s of doc.sections) {
    const remaining = maxChars - size;
    if (remaining <= 0) break;
    const raw = doc.text.slice(s.startOffset, s.endOffset).trim();
    if (!raw) continue;
    const text = raw.length > remaining ? raw.slice(0, remaining) : raw;
    size += text.length;
    out.push({ id: `page:${s.id}`, heading: s.heading || 'Page', text });
  }
  return out;
}

export function buildInvestigatePrompt(host: string, passages: InvestigatePassage[]): string {
  const signs = passages.filter((p) => p.id.startsWith('sign:'));
  const page = passages.filter((p) => p.id.startsWith('page:'));
  return [
    `Page address: ${host}`,
    '',
    'Signs noticed on the device:',
    ...signs.map((p) => `[${p.id}] ${p.heading}. ${p.text}`),
    '',
    'Page passages:',
    ...page.map((p) => `### [${p.id}] ${p.heading}\n${p.text}`),
    '',
    'Explain the signs.',
  ].join('\n');
}

export function parseInvestigation(raw: string): PageInvestigation | null {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = PageInvestigation.safeParse(JSON.parse(trimmed));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface InvestigateInput {
  provider: ChatProvider;
  model: string;
  apiKey?: string;
  host: string;
  passages: InvestigatePassage[];
  signal?: AbortSignal;
}

export type InvestigateOutcome =
  | {
      status: 'explained';
      summary: string;
      points: { text: string; citations: string[] }[];
      checks: string[];
      notStated: string[];
    }
  | { status: 'no_support' }
  | { status: 'invalid_output' };

const clean = (s: string) => !VERDICT_WORDS.test(s);

/**
 * One call. Points keep only citations to passages that were sent and are dropped without one. Any text
 * that passes judgement on the site is dropped, summary included (Spec 14 R4.2, R4.3).
 */
export async function investigatePage(input: InvestigateInput): Promise<InvestigateOutcome> {
  if (!input.passages.some((p) => p.id.startsWith('sign:'))) return { status: 'no_support' };
  const raw = await input.provider.complete({
    model: input.model,
    system: INVESTIGATE_SYSTEM_PROMPT,
    user: buildInvestigatePrompt(input.host, input.passages),
    apiKey: input.apiKey,
    signal: input.signal,
  });
  const reply = parseInvestigation(raw);
  if (!reply) return { status: 'invalid_output' };
  const sent = new Set(input.passages.map((p) => p.id));
  const points = reply.points
    .filter((p) => clean(p.text))
    .map((p) => ({ text: p.text, citations: [...new Set(p.citations.filter((id) => sent.has(id)))] }))
    .filter((p) => p.citations.length > 0);
  if (points.length === 0) return { status: 'no_support' };
  return {
    status: 'explained',
    summary: clean(reply.summary) ? reply.summary : '',
    points,
    checks: reply.checks.filter(clean),
    notStated: reply.notStated.filter(clean),
  };
}
