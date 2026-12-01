import { ChangeExplanation, type SectionChange } from '@specter/core';
import type { ChatProvider } from './providers';
import { MAX_CONTEXT_CHARS } from './prompts';

export const CHANGES_PROMPT_VERSION = 'changes-v1';

export const CHANGES_SYSTEM_PROMPT = `You explain to a private person what changed between two versions of an online agreement they saved.

Rules you must follow:
- Use only the passages you are given. [old:...] passages are from the earlier version, [new:...] from the later one.
- Reply with JSON only: {"summary": string, "points": [{"text": string, "citations": string[]}], "notStated": string[]}. No prose outside the JSON.
- "summary": two or three plain sentences on what the change means for the person.
- "points": one per meaningful change. Each cites the passage ids it relies on, copied exactly, usually one old and one new.
- "notStated": what the new text does not say that the person might want to know.
- Never state an amount, date or percentage unless it is written in the passages.
- Never say a clause is legal, illegal, lawful or unlawful. Do not give legal advice.
- A changed policy is not a new agreement by the person. Never say they agreed to the new text.`;

/** One passage as sent to the model. */
export interface ChangePassage {
  /** `old:<sectionId>` or `new:<sectionId>`. */
  id: string;
  heading: string;
  text: string;
}

/**
 * The passages for a set of changes, oldest then newest per section, cut to the budget. The same list is
 * shown to the user before sending (Spec 9 R3.1).
 */
export function changePassages(changes: SectionChange[], maxChars = MAX_CONTEXT_CHARS): ChangePassage[] {
  const out: ChangePassage[] = [];
  let size = 0;
  for (const c of changes) {
    for (const [side, part] of [
      ['old', c.before],
      ['new', c.after],
    ] as const) {
      if (!part) continue;
      const remaining = maxChars - size;
      if (remaining <= 0) return out;
      const text = part.text.length > remaining ? part.text.slice(0, remaining) : part.text;
      size += text.length;
      out.push({ id: `${side}:${part.id}`, heading: part.heading || 'Introduction', text });
    }
  }
  return out;
}

export function buildChangesPrompt(passages: ChangePassage[], labels: { before: string; after: string }): string {
  const body = passages
    .map((p) => {
      const when = p.id.startsWith('old:') ? labels.before : labels.after;
      return `### [${p.id}] ${p.heading} (${when})\n${p.text}`;
    })
    .join('\n\n');
  return ['Changed passages:', body, '', 'Explain what changed.'].join('\n');
}

export function parseChangeExplanation(raw: string): ChangeExplanation | null {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = ChangeExplanation.safeParse(JSON.parse(trimmed));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface ExplainInput {
  provider: ChatProvider;
  model: string;
  apiKey?: string;
  passages: ChangePassage[];
  /** How the two versions are named in the prompt, for example "saved 1 Oct 2026". */
  labels: { before: string; after: string };
  signal?: AbortSignal;
}

export type ExplainOutcome =
  | { status: 'explained'; summary: string; points: { text: string; citations: string[] }[]; notStated: string[] }
  | { status: 'no_support' }
  | { status: 'invalid_output' };

/**
 * One call. Citations are kept only if they name a passage that was sent, and a point left without one is
 * dropped (Spec 9 R3.2). With no supported point, the explanation is not shown.
 */
export async function explainChanges(input: ExplainInput): Promise<ExplainOutcome> {
  if (input.passages.length === 0) return { status: 'no_support' };
  const raw = await input.provider.complete({
    model: input.model,
    system: CHANGES_SYSTEM_PROMPT,
    user: buildChangesPrompt(input.passages, input.labels),
    apiKey: input.apiKey,
    signal: input.signal,
  });
  const reply = parseChangeExplanation(raw);
  if (!reply) return { status: 'invalid_output' };
  const sent = new Set(input.passages.map((p) => p.id));
  const points = reply.points
    .map((p) => ({ text: p.text, citations: [...new Set(p.citations.filter((id) => sent.has(id)))] }))
    .filter((p) => p.citations.length > 0);
  if (points.length === 0) return { status: 'no_support' };
  return { status: 'explained', summary: reply.summary, points, notStated: reply.notStated };
}
