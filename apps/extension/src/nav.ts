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

/** Help and utility pages (Spec 12): `help`, `terms`, `privacy`, `disclaimer`, `whats-new`, or `article/<slug>`. */
export type HelpRoute = 'help' | 'terms' | 'privacy' | 'disclaimer' | 'whats-new' | `article/${string}`;

export async function openHelp(route: HelpRoute = 'help'): Promise<void> {
  await chrome.tabs.create({ url: chrome.runtime.getURL(`help.html#${route}`) });
}

/** Opens the Graveyard's Changes view for one agreement, optionally on two versions (Spec 9 R2). */
export async function openChanges(agreementId: string, a?: string, b?: string): Promise<void> {
  const parts = [`changes=${encodeURIComponent(agreementId)}`];
  if (a && b) parts.push(`a=${encodeURIComponent(a)}`, `b=${encodeURIComponent(b)}`);
  await chrome.tabs.create({ url: chrome.runtime.getURL(`graveyard.html#${parts.join('&')}`) });
}

/** The Changes target in a Graveyard address: agreement and optional version pair. */
export function changesFromHash(hash: string): { agreementId: string; a: string | null; b: string | null } | null {
  const read = (name: string): string | null => {
    const m = new RegExp(`(?:^#|&)${name}=([^&]+)`).exec(hash);
    if (!m) return null;
    try {
      return decodeURIComponent(m[1]!);
    } catch {
      return null;
    }
  };
  const agreementId = read('changes');
  return agreementId ? { agreementId, a: read('a'), b: read('b') } : null;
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

/** Opens the Graveyard's Reminders view (Spec 11), with the form linked to an agreement when one is given. */
export async function openReminders(agreementId?: string): Promise<void> {
  const hash = agreementId ? `#reminders&for=${encodeURIComponent(agreementId)}` : '#reminders';
  await chrome.tabs.create({ url: chrome.runtime.getURL(`graveyard.html${hash}`) });
}

/** A Reminders address: `{ agreementId }` (null when not linked), or null when the address is not Reminders. */
export function remindersFromHash(hash: string): { agreementId: string | null } | null {
  if (!/^#reminders(?:&|$)/.test(hash)) return null;
  const m = /&for=([^&]+)/.exec(hash);
  if (!m) return { agreementId: null };
  try {
    return { agreementId: decodeURIComponent(m[1]!) };
  } catch {
    return { agreementId: null };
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
