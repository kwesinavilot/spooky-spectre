import type { HighlightCard } from './messaging';

/**
 * "Open in Specter" on the page's popover. The background opens the side panel from the click; a panel that
 * was closed has lost its analysis (findings live in memory only), so the popover's card is handed over for
 * the panel to show. It is kept in chrome.storage.session (memory, never on disk) and removed when read.
 * It holds the card's model-written title and sentence, the impact label and the section heading, never
 * page text.
 */

export const PENDING_KEY = 'pendingFinding';
/** A hand-over older than this is ignored: the user has moved on. */
export const PENDING_MAX_AGE_MS = 30_000;

export interface PendingFinding {
  tabId: number;
  id: string;
  card: HighlightCard;
  section: string;
  at: number;
}

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);

/** Checks a message from the page before it is used. Returns null when anything is off. */
export function parseOpenFinding(raw: unknown, tabId: number, now = Date.now()): PendingFinding | null {
  const m = raw as { type?: unknown; id?: unknown; card?: Record<string, unknown>; section?: unknown };
  if (m?.type !== 'open-finding' || !m.card || typeof m.card !== 'object') return null;
  const id = str(m.id, 200);
  const title = str(m.card.title, 300);
  const impact = str(m.card.impact, 40);
  const sentence = str(m.card.sentence, 600);
  const section = str(m.section ?? '', 300);
  if (!id || !title || !impact || sentence === null || section === null) return null;
  return { tabId, id, card: { id, title, impact, sentence }, section, at: now };
}

/** The hand-over for this tab, if fresh. Always removes it, so it is shown once. */
export async function takePendingFinding(tabId: number, now = Date.now()): Promise<PendingFinding | null> {
  const stored = (await chrome.storage.session.get(PENDING_KEY))[PENDING_KEY] as PendingFinding | undefined;
  await chrome.storage.session.remove(PENDING_KEY);
  if (!stored || stored.tabId !== tabId || now - stored.at > PENDING_MAX_AGE_MS) return null;
  return stored;
}
