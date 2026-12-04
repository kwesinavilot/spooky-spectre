import { budgetChars, buildUserPrompt, estimateTokens, SYSTEM_PROMPT } from '@specter/ai';
import { ExtractedDocument, findCandidates, type ClauseFinding } from '@specter/core';
import { PROVIDERS, type ProviderId } from './aiConnect';
import { runAnalysis } from './analysisRunner';
import { db } from './db/database';
import { getPrefs } from './prefs';

/**
 * Automatic AI analysis (Spec 15). Runs in the background worker, only when the user turned on "Analyze
 * automatically with AI" and accepted its consent. A content script that detected an agreement sends the
 * extracted text; the worker sends the candidate clauses to the user's provider, checks every quote, and
 * returns the verified findings. Nothing is stored: results are cached in the worker's memory by document
 * hash, so the same agreement is sent once per version while the worker lives. A daily token budget stops
 * it; the count (numbers only) is kept in chrome.storage.local.
 */

const USAGE_KEY = 'autoUsage';
const cache = new Map<string, ClauseFinding[]>();
const inFlight = new Map<string, Promise<AutoOutcome>>();

export type AutoOutcome =
  | { status: 'done'; findings: ClauseFinding[] }
  | { status: 'skipped'; reason: 'off' | 'no_provider' | 'budget' | 'no_candidates' | 'invalid' | 'failed' };

function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Tokens used by automatic analysis today. */
export async function readAutoUsage(now = new Date()): Promise<number> {
  const stored = (await chrome.storage.local.get(USAGE_KEY))[USAGE_KEY] as { day?: string; tokens?: number } | undefined;
  return stored?.day === today(now) && typeof stored.tokens === 'number' ? stored.tokens : 0;
}

async function addUsage(tokens: number, now = new Date()): Promise<void> {
  const used = await readAutoUsage(now);
  await chrome.storage.local.set({ [USAGE_KEY]: { day: today(now), tokens: used + tokens } });
}

/** True when this request fits in what is left of today's budget. Pure, for tests. */
export function withinBudget(used: number, cost: number, daily: number): boolean {
  return used + cost <= daily;
}

/** The provider chosen in AI connectivity, from the settings store the extension pages share. */
async function chosenProvider(): Promise<ProviderId | null> {
  const row = await db.settings.get('settings');
  const id = (row?.value as { providerId?: string } | undefined)?.providerId ?? null;
  return (PROVIDERS.find((p) => p.id === id)?.id ?? null) as ProviderId | null;
}

/** Analyzes one detected agreement, if the user allowed it. `raw` comes from a content script and is checked. */
export async function autoAnalyze(raw: unknown, tabId: number): Promise<AutoOutcome> {
  const prefs = await getPrefs();
  if (!prefs.autoAnalyze) return { status: 'skipped', reason: 'off' };
  const parsed = ExtractedDocument.safeParse(raw);
  if (!parsed.success) return { status: 'skipped', reason: 'invalid' };
  const doc = parsed.data;

  const hit = cache.get(doc.documentHash);
  if (hit) return { status: 'done', findings: hit };
  const running = inFlight.get(doc.documentHash);
  if (running) return running;

  const job = (async (): Promise<AutoOutcome> => {
    const providerId = await chosenProvider();
    if (!providerId || !prefs.aiModel) return { status: 'skipped', reason: 'no_provider' };
    const candidates = findCandidates(doc);
    if (candidates.length === 0) return { status: 'skipped', reason: 'no_candidates' };
    const cost = estimateTokens(SYSTEM_PROMPT + buildUserPrompt(doc, candidates, budgetChars(prefs.tokenBudget)));
    if (!withinBudget(await readAutoUsage(), cost, prefs.autoAnalyzeDailyTokens)) {
      return { status: 'skipped', reason: 'budget' };
    }
    await addUsage(cost);
    const run = await runAnalysis(doc, providerId, new AbortController().signal, tabId);
    if (run.failure || run.snapshot.mode !== 'ai') return { status: 'skipped', reason: 'failed' };
    const findings = run.snapshot.findings.map((f) => ({ ...f, source: 'ai' as const }));
    cache.set(doc.documentHash, findings);
    return { status: 'done', findings };
  })();
  inFlight.set(doc.documentHash, job);
  try {
    return await job;
  } finally {
    inFlight.delete(doc.documentHash);
  }
}
