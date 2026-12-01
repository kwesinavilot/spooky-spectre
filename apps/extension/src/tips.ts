import { db } from './db/database';

/** One-time tips in the side panel (Spec 12 R5). Dismissals live in the Dexie `dismissedTips` table. */
export const TIPS = {
  'page-analyze': {
    title: 'Nothing is sent until you ask',
    text: 'Analyze agreement reads this page on your device. With an AI model, only the sections that may hold clauses are sent.',
  },
  'findings-show': {
    title: 'Check the exact words',
    text: 'Show on page jumps to the quoted clause. The ghost markers on the page open the same finding.',
  },
  'ask-cite': {
    title: 'Answers show their source',
    text: 'What the agreement says is cited. General background that is not from it is labelled as such.',
  },
} as const;

export type TipId = keyof typeof TIPS;

export async function isTipDismissed(id: TipId): Promise<boolean> {
  return (await db.dismissedTips.get(id)) !== undefined;
}

export async function dismissTip(id: TipId, now = new Date()): Promise<void> {
  await db.dismissedTips.put({ id, dismissedAt: now.toISOString() });
}

/** Shows every tip again. */
export async function resetTips(): Promise<void> {
  await db.dismissedTips.clear();
}
