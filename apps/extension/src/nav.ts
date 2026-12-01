import type { SpecterPage } from './pages';

/**
 * Opens a full-page extension tab. WXT outputs each HTML entrypoint as <name>.html.
 */
export async function openTab(page: SpecterPage): Promise<void> {
  await chrome.tabs.create({ url: chrome.runtime.getURL(`${page}.html`) });
}

/** Opens the Graveyard, on one saved agreement when an id is given (Spec 8 R3.6). */
export async function openGraveyard(agreementId?: string): Promise<void> {
  const hash = agreementId ? `#agreement=${encodeURIComponent(agreementId)}` : '';
  await chrome.tabs.create({ url: chrome.runtime.getURL(`graveyard.html${hash}`) });
}

/** The agreement id in a Graveyard address, or null. */
export function agreementFromHash(hash: string): string | null {
  const m = /(?:^#|&)agreement=([^&]+)/.exec(hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}

export async function focusOrCreateTab(page: SpecterPage): Promise<void> {
  const url = chrome.runtime.getURL(`${page}.html`);
  const tabs = await chrome.tabs.query({ url });
  if (tabs[0]?.id !== undefined) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    if (tabs[0].windowId !== undefined) {
      await chrome.windows.update(tabs[0].windowId, { focused: true });
    }
    return;
  }
  await chrome.tabs.create({ url });
}
