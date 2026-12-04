import { cleanUrl, DetectionResult, domainOf } from '@specter/core';
import { sendToTab, type SpecterMessage } from './messaging';
import { autoAnalyze } from './autoAnalysis';
import { getPrefs } from './prefs';
import {
  clearPendingConsent,
  clearTabState,
  getPendingConsent,
  getTabState,
  setPendingConsent,
  setTabState,
} from './tabState';
import { syncRegistrations } from './access';

/**
 * Background message handling, separate from the entrypoint so it can be
 * unit tested with a mocked `chrome`.
 */
export async function handleBackgroundMessage(
  message: SpecterMessage,
  sender: Pick<chrome.runtime.MessageSender, 'tab' | 'frameId'>,
): Promise<SpecterMessage | undefined> {
  switch (message.type) {
    case 'ping':
      return { type: 'pong' };
    case 'get-status':
      return { type: 'status', status: 'idle' };
    case 'detected': {
      const tabId = sender.tab?.id;
      // Only the top frame reports for a tab.
      if (tabId === undefined || (sender.frameId ?? 0) !== 0) return undefined;
      // The content script runs inside the page, so its report is checked here (NFR-02).
      const parsed = message.result === undefined ? undefined : DetectionResult.safeParse(message.result);
      if (parsed && !parsed.success) return undefined;
      const result = parsed?.data;
      const url = sender.tab?.url ? cleanUrl(sender.tab.url) : result?.url ?? '';
      await setTabState(tabId, { url, excluded: message.excluded === true, result });
      void chrome.runtime.sendMessage({ type: 'tab-state-changed', tabId }).catch(() => {});
      return undefined;
    }
    case 'get-tab-state':
      return { type: 'tab-state', state: await getTabState(message.tabId) };
    case 'consent-observed': {
      // From the page, so checked here (NFR-02). Only the top frame, only a clear choice, only when the
      // user asked Specter to offer consent logging. Nothing is written to disk until the user presses Save.
      const tabId = sender.tab?.id;
      if (tabId === undefined || (sender.frameId ?? 0) !== 0) return undefined;
      if (message.choice !== 'accepted' && message.choice !== 'rejected') return undefined;
      if (typeof message.controlLabel !== 'string' || message.controlLabel.length === 0) return undefined;
      if (!(await getPrefs()).offerConsentLog) return undefined;
      const domain = sender.tab?.url ? domainOf(sender.tab.url) : '';
      if (!domain) return undefined;
      await setPendingConsent(tabId, {
        domain,
        choice: message.choice,
        controlLabel: message.controlLabel.slice(0, 80),
        observedAt: new Date().toISOString(),
      });
      void chrome.runtime.sendMessage({ type: 'pending-consent-changed', tabId }).catch(() => {});
      return undefined;
    }
    case 'auto-analyze': {
      // Spec 15: only from a tab's top frame; autoAnalyze checks the opt-in, the document and the budget.
      const tabId = sender.tab?.id;
      if (tabId === undefined || (sender.frameId ?? 0) !== 0) return undefined;
      void autoAnalyze(message.doc, tabId).then((out) => {
        if (out.status !== 'done') return;
        void sendToTab(tabId, { type: 'auto-ai-findings', documentHash: message.doc.documentHash, findings: out.findings });
      });
      return undefined;
    }
    case 'get-pending-consent':
      return { type: 'pending-consent', pending: await getPendingConsent(message.tabId) };
    case 'clear-pending-consent':
      await clearPendingConsent(message.tabId);
      return undefined;
    default:
      return undefined;
  }
}

/** A tab navigated to a new URL: its old result no longer applies (FR-PRV-03). */
export async function handleTabUpdated(tabId: number, changeInfo: { url?: string }): Promise<void> {
  if (changeInfo.url === undefined) return;
  const state = await getTabState(tabId);
  if (state && state.url !== cleanUrl(changeInfo.url)) {
    await clearTabState(tabId);
    void chrome.runtime.sendMessage({ type: 'tab-state-changed', tabId }).catch(() => {});
  }
}

export async function handleTabRemoved(tabId: number): Promise<void> {
  await clearTabState(tabId);
}

export async function handlePermissionsChanged(): Promise<void> {
  await syncRegistrations();
}
