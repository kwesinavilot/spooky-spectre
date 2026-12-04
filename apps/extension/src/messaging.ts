import type { ClauseFinding, DetectionResult, ExtractedDocument } from '@specter/core';

/** What the background worker keeps per tab, in chrome.storage.session (FR-PRV-03). */
export interface TabState {
  /** Origin and path of the page the result belongs to. */
  url: string;
  excluded: boolean;
  result?: DetectionResult;
}

/** What the popover on the page shows for a highlighted finding. Plain text only. */
export interface HighlightCard {
  id: string;
  title: string;
  /** "High impact", "Medium impact" or "Low impact". */
  impact: string;
  /** One sentence on what the clause could mean for the reader. */
  sentence: string;
}

/** One verified finding as the page needs it: where it is, how it is drawn, and what the popover says. */
export interface MarkItem {
  id: string;
  quote: string;
  effect: string;
  card: HighlightCard;
  concern: 'low' | 'medium' | 'high';
  confidence: number;
  verified: boolean;
  /** Section heading the clause is in, for the callout ("§ 4.2 Subscription and renewal"). */
  section: string;
  /** `rules` for on-device findings (Spec 15): the popover says "Found on device". */
  source?: 'ai' | 'rules';
}

export type ExtractTarget = 'page' | 'banner';
export type ExtractFailure = 'excluded' | 'pdf' | 'no_access' | 'nothing_found' | 'error';

/**
 * Typed messages between the content script, background worker, side panel
 * and popup (Spec 2 design section 6). Extract messages carry a requestId so a
 * late answer to an old request is ignored.
 */
export type SpecterMessage =
  | { type: 'ping' }
  | { type: 'pong' }
  | { type: 'get-status' }
  | { type: 'status'; status: string }
  // content script -> background
  | { type: 'detected'; result?: DetectionResult; excluded?: boolean }
  // side panel or popup -> background
  | { type: 'get-tab-state'; tabId: number }
  | { type: 'tab-state'; state: TabState | null }
  // background -> extension pages
  | { type: 'tab-state-changed'; tabId: number }
  // side panel -> content script
  | { type: 'highlight'; quote: string; effect: string; card?: HighlightCard; item?: MarkItem }
  // side panel -> content script: draw a marker for every verified finding of the analysis
  | { type: 'show-marks'; items: MarkItem[] }
  | { type: 'marks-shown'; count: number }
  | { type: 'highlighted'; found: boolean }
  // page popover -> side panel: open the finding in the Findings tab
  | { type: 'focus-finding'; id: string }
  // page popover -> background (opens the side panel) and side panel (focuses the finding)
  | { type: 'open-finding'; id: string; card: HighlightCard; section: string }
  | { type: 'clear-highlight' }
  | { type: 'get-detection' }
  | { type: 'detection'; result?: DetectionResult; excluded?: boolean }
  | { type: 'extract'; requestId: string; target: ExtractTarget }
  // content script -> side panel
  | { type: 'extracted'; requestId: string; doc: ExtractedDocument }
  | { type: 'extract-failed'; requestId: string; reason: ExtractFailure }
  // content script -> background: the user clicked a detected accept or reject cookie control (Spec 8 R2.3)
  | { type: 'consent-observed'; choice: 'accepted' | 'rejected'; controlLabel: string }
  // side panel -> background
  | { type: 'get-pending-consent'; tabId: number }
  | { type: 'pending-consent'; pending: PendingConsent | null }
  | { type: 'clear-pending-consent'; tabId: number }
  // background -> extension pages
  | { type: 'pending-consent-changed'; tabId: number }
  // any extension page -> others: saved data changed
  | { type: 'graveyard-changed' }
  // Spec 15, automatic findings.
  // content script -> background: analyze this detected agreement with AI (only with the opt-in)
  | { type: 'auto-analyze'; doc: ExtractedDocument }
  // background -> content script: verified AI findings for the agreement it sent
  | { type: 'auto-ai-findings'; documentHash: string; findings: ClauseFinding[] }
  // side panel -> content script: the findings Specter made by itself on this page, if any
  | { type: 'get-auto-findings' }
  | { type: 'auto-findings'; result: AutoFindings | null }
  // content script -> side panel: automatic findings for this tab changed
  | { type: 'auto-findings-changed' };

/** Findings Specter made without a click (Spec 15). Held in the content script's memory only. */
export interface AutoFindings {
  doc: ExtractedDocument;
  findings: ClauseFinding[];
  /** `rules`: on-device; `ai`: automatic AI analysis, verified. */
  source: 'rules' | 'ai';
}

/** A click Specter observed and may offer to save. Kept per tab in session storage, never written to disk. */
export interface PendingConsent {
  domain: string;
  choice: 'accepted' | 'rejected';
  controlLabel: string;
  observedAt: string;
}

export async function sendMessage(message: SpecterMessage): Promise<SpecterMessage | undefined> {
  try {
    return (await chrome.runtime.sendMessage(message)) as SpecterMessage | undefined;
  } catch {
    // The receiver may be absent (for example no extension page is open); fail soft.
    return undefined;
  }
}

export async function sendToTab(
  tabId: number,
  message: SpecterMessage,
): Promise<SpecterMessage | undefined> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as SpecterMessage | undefined;
  } catch {
    // No content script in that tab yet.
    return undefined;
  }
}

export function onMessage(
  handler: (
    message: SpecterMessage,
    sender: chrome.runtime.MessageSender,
  ) => SpecterMessage | undefined | Promise<SpecterMessage | undefined>,
): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const result = handler(message as SpecterMessage, sender);
    if (result instanceof Promise) {
      result.then((r) => sendResponse(r));
      return true;
    }
    sendResponse(result);
    return false;
  });
}
