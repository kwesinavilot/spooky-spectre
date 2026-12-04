import { useFindings } from './findingsStore';
import { sendToTab } from './messaging';

/**
 * Brings the findings Specter made by itself on a page (Spec 15) into the side panel, so Findings shows them
 * without pressing Analyze. They come from the content script's memory. An analysis the user ran on this
 * tab takes precedence, unless the automatic one is newer AI work on the same agreement.
 * Returns the number of findings published.
 */
export async function loadAutoFindings(tabId: number): Promise<number> {
  const reply = await sendToTab(tabId, { type: 'get-auto-findings' });
  if (reply?.type !== 'auto-findings' || !reply.result) return 0;
  const { doc, findings, source } = reply.result;
  const current = useFindings.getState();
  const sameDoc = current.doc?.documentHash === doc.documentHash && current.tabId === tabId;
  // Keep a manual AI analysis of this agreement; replace on-device results with AI ones when they arrive.
  if (sameDoc && (current.mode === 'ai' || source === 'rules')) return current.findings.length;
  current.publish({
    doc,
    tabId,
    mode: source === 'ai' ? 'ai' : 'rules',
    failure: null,
    findings,
    rejected: 0,
    corrected: 0,
    candidateCount: findings.length,
  });
  return findings.length;
}
