import { DESIGN_TOKENS, hasStrongSign } from '@specter/core';
import type { PendingConsent, TabState } from './messaging';

const key = (tabId: number) => `tab:${tabId}`;
const consentKey = (tabId: number) => `consent:${tabId}`;

/** An observed click waiting for the user's Save or Not now (Spec 8 R2.3). Session only. */
export async function getPendingConsent(tabId: number): Promise<PendingConsent | null> {
  const stored = (await chrome.storage.session.get(consentKey(tabId)))[consentKey(tabId)] as PendingConsent | undefined;
  return stored ?? null;
}

export async function setPendingConsent(tabId: number, pending: PendingConsent): Promise<void> {
  await chrome.storage.session.set({ [consentKey(tabId)]: pending });
}

export async function clearPendingConsent(tabId: number): Promise<void> {
  await chrome.storage.session.remove(consentKey(tabId));
}

/**
 * Per-tab detection state, kept in chrome.storage.session because the service
 * worker can stop at any time (Spec 2 design section 6). Holds only the
 * detection result (labels, link text, anchors), never page body text.
 */
export async function getTabState(tabId: number): Promise<TabState | null> {
  const stored = (await chrome.storage.session.get(key(tabId)))[key(tabId)] as TabState | undefined;
  return stored ?? null;
}

export async function setTabState(tabId: number, state: TabState): Promise<void> {
  await chrome.storage.session.set({ [key(tabId)]: state });
  // The same dot for an agreement and for strong signs worth checking (Spec 14 R3.1); never a count or a color.
  await setBadge(
    tabId,
    !state.excluded && ((state.result?.kinds.length ?? 0) > 0 || hasStrongSign(state.result?.pageSigns)),
  );
}

export async function clearTabState(tabId: number): Promise<void> {
  // A pending observed click belongs to the page it happened on.
  await chrome.storage.session.remove([key(tabId), consentKey(tabId)]);
  await setBadge(tabId, false);
}

/**
 * The toolbar badge is a small dot in the medium color when an agreement is
 * detected (FR-DET-11). It never shows a number or a risk color. A single
 * space renders as a dot-sized badge; empty text clears it.
 */
export async function setBadge(tabId: number, on: boolean): Promise<void> {
  try {
    await chrome.action.setBadgeText({ tabId, text: on ? ' ' : '' });
    if (on) await chrome.action.setBadgeBackgroundColor({ tabId, color: DESIGN_TOKENS.medium });
  } catch {
    // The tab may have closed in the meantime.
  }
}
