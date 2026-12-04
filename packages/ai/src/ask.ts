import { AskReply, type RetrievedSection } from '@specter/core';
import type { ChatProvider } from './providers';

export const ASK_PROMPT_VERSION = 'ask-v2';

/** Earlier turns sent with a question, so follow-ups make sense. */
export const ASK_HISTORY_TURNS = 4;
/** Each earlier answer is cut to this length in the prompt. */
const HISTORY_ANSWER_CHARS = 600;
const MAX_FOLLOW_UPS = 3;

export const NOT_STATED_ANSWER = 'The terms do not say.';

export const ASK_SYSTEM_PROMPT = `You are Specter, chatting with a person about one online agreement they are reading. Talk like a clear, friendly expert: plain words, short paragraphs, no jargon unless you explain it.

There are two kinds of statement, and they go in different fields:
1. "answer": what THIS agreement says or means for the person. Use only the agreement sections you are given. Explain in your own words. Quote at most a short phrase, and only when the exact wording matters (an amount, a deadline, a defined term). List the section ids you relied on in "citations", copied exactly from the section headers.
2. "general": optional background that is not from this agreement, such as what a legal term or a common practice usually means. Keep it short. Never present it as what this agreement says. Use null when it adds nothing.

Rules you must follow:
- Reply with JSON only: {"answer": string, "general": string or null, "citations": string[], "notStated": boolean, "followUps": string[]}. No prose outside the JSON.
- If the sections do not answer the question about this agreement, set "notStated" to true, "citations" to [], and "answer" to "The terms do not say." You may still give general background.
- Never state an amount, date or percentage about this agreement unless it is written in the sections.
- Never say a clause is legal, illegal, lawful or unlawful, and do not give legal advice. You may say what the person might want to check or ask the company.
- Use the earlier conversation to understand follow-up questions. Facts about the agreement still come only from the sections.
- "citations" must be section ids exactly as written inside the square brackets of the section headers, for example "s-4". Never cite a heading or a number on its own.
- If the message is a greeting, thanks or small talk rather than a question, reply briefly and warmly in "general", set "answer" to "", "notStated" to false and "citations" to [].
- "followUps": up to 3 short questions the person might ask next about this agreement, based on the sections you were given.`;

export interface AskTurn {
  question: string;
  answer: string;
}

export function buildAskPrompt(question: string, sections: RetrievedSection[], history: AskTurn[] = []): string {
  const body =
    sections.length > 0
      ? sections.map((s) => `### [${s.id}] ${s.heading || 'Introduction'}\n${s.text}`).join('\n\n')
      : '(No section of the agreement matched this question.)';
  const recent = history.slice(-ASK_HISTORY_TURNS);
  const convo =
    recent.length > 0
      ? [
          'Earlier in this conversation:',
          ...recent.map((t) => `Person: ${t.question}\nSpecter: ${t.answer.slice(0, HISTORY_ANSWER_CHARS)}`),
          '',
        ]
      : [];
  return ['Agreement sections:', body, '', ...convo, `Question: ${question}`].join('\n');
}

/** The JSON object in a reply: a Markdown fence is stripped, and text around the object is ignored. */
function jsonObject(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

const cut = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : v);

/**
 * Parses and validates the reply. Small slips that do not change the meaning are tidied first: numbers as
 * citations, too many follow-ups, over-long text. Anything else that does not match the schema is rejected.
 */
export function parseAskReply(raw: string): AskReply | null {
  const json = jsonObject(raw);
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  const tidy = {
    ...o,
    answer: cut(o.answer ?? '', 2000),
    general: o.general === undefined ? null : cut(o.general, 1200),
    citations: Array.isArray(o.citations) ? o.citations.map((c) => String(c)).slice(0, 8) : o.citations,
    followUps: Array.isArray(o.followUps)
      ? o.followUps.filter((q) => typeof q === 'string').map((q) => (q as string).slice(0, 160)).slice(0, 5)
      : [],
  };
  const parsed = AskReply.safeParse(tidy);
  return parsed.success ? parsed.data : null;
}

/**
 * Maps a cited id to a section that was sent. Accepts the id as written, with brackets, a "§" or different
 * case, and a section's heading in place of its id. Returns null when it names nothing that was sent.
 */
export function matchCitation(cited: string, sections: RetrievedSection[]): string | null {
  const c = cited.trim().replace(/^[[(§\s]+|[\])\s]+$/g, '').trim().toLowerCase();
  if (!c) return null;
  const byId = sections.find((s) => s.id.toLowerCase() === c);
  if (byId) return byId.id;
  const byHeading = sections.find((s) => s.heading && s.heading.trim().toLowerCase() === c);
  return byHeading?.id ?? null;
}

export interface AskInput {
  provider: ChatProvider;
  model: string;
  apiKey?: string;
  question: string;
  sections: RetrievedSection[];
  /** Earlier turns, oldest first. Only the last few are sent. */
  history?: AskTurn[];
  signal?: AbortSignal;
}

export type AskOutcome =
  | {
      status: 'answered';
      answer: string;
      /** Background not from the agreement, or null. Shown with its own label. */
      general: string | null;
      citations: string[];
      notStated: boolean;
      followUps: string[];
    }
  /** A greeting or small talk: a short reply, nothing about the agreement. */
  | { status: 'chat'; reply: string; followUps: string[] }
  /**
   * The model answered about the agreement but cited nothing that was sent, so the answer cannot be checked
   * and is not shown. Different from "The terms do not say", which is a claim about the text.
   */
  | { status: 'unverified'; general: string | null; followUps: string[] }
  | { status: 'invalid_output' };

/**
 * One turn of a conversation, one model call. A statement about the agreement that cites no section
 * that was sent is not shown: the answer becomes "The terms do not say." General background is kept,
 * because it is always labelled as not from the agreement. Provider errors are thrown as ProviderError.
 */
export async function askDocument(input: AskInput): Promise<AskOutcome> {
  const raw = await input.provider.complete({
    model: input.model,
    system: ASK_SYSTEM_PROMPT,
    user: buildAskPrompt(input.question, input.sections, input.history ?? []),
    apiKey: input.apiKey,
    signal: input.signal,
  });
  const reply = parseAskReply(raw);
  if (!reply) return { status: 'invalid_output' };

  const citations = [
    ...new Set(reply.citations.map((c) => matchCitation(c, input.sections)).filter((id): id is string => id !== null)),
  ];
  const general = reply.general?.trim() ? reply.general.trim() : null;
  const seen = new Set<string>();
  const followUps = reply.followUps
    .map((q) => q.trim())
    .filter((q) => q.length > 0 && q.toLowerCase() !== input.question.trim().toLowerCase())
    .filter((q) => (seen.has(q.toLowerCase()) ? false : (seen.add(q.toLowerCase()), true)))
    .slice(0, MAX_FOLLOW_UPS);

  const answer = reply.answer.trim();
  if (citations.length > 0 && answer) {
    return { status: 'answered', answer, general, citations, notStated: reply.notStated, followUps };
  }
  // Small talk: nothing about the agreement was said.
  if (!answer && !reply.notStated) {
    return general ? { status: 'chat', reply: general, followUps } : { status: 'invalid_output' };
  }
  // The model says the text is silent: that needs no citation.
  if (reply.notStated || answer === NOT_STATED_ANSWER) {
    return { status: 'answered', answer: NOT_STATED_ANSWER, general, citations: [], notStated: true, followUps };
  }
  // A statement about the agreement with nothing to check it against.
  return { status: 'unverified', general, followUps };
}
