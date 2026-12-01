import { beforeEach, describe, expect, it } from 'vitest';
import { installChromeMock } from './chromeMock';
import { handleBackgroundMessage, handleTabRemoved } from '../src/backgroundHandlers';
import { setPrefs } from '../src/prefs';
import { getPendingConsent } from '../src/tabState';

const top = { tab: { id: 3, url: 'https://www.gazette.example/news?id=1' } as chrome.tabs.Tab, frameId: 0 };
const click = { type: 'consent-observed', choice: 'rejected', controlLabel: 'Reject all' } as const;

beforeEach(() => {
  installChromeMock();
});

describe('observed cookie clicks (Spec 8 R2.3)', () => {
  it('ignores the click unless the user turned on consent logging', async () => {
    await setPrefs({ offerConsentLog: false });
    await handleBackgroundMessage(click, top);
    expect(await getPendingConsent(3)).toBeNull();
  });

  it('keeps one pending offer per tab, with the domain only', async () => {
    await setPrefs({ offerConsentLog: true });
    await handleBackgroundMessage(click, top);
    expect(await getPendingConsent(3)).toMatchObject({ domain: 'gazette.example', choice: 'rejected', controlLabel: 'Reject all' });

    const reply = await handleBackgroundMessage({ type: 'get-pending-consent', tabId: 3 }, top);
    expect(reply).toMatchObject({ type: 'pending-consent', pending: { choice: 'rejected' } });

    await handleBackgroundMessage({ type: 'clear-pending-consent', tabId: 3 }, top);
    expect(await getPendingConsent(3)).toBeNull();
  });

  it('ignores frames, unknown choices, and forgets the offer when the tab closes', async () => {
    await setPrefs({ offerConsentLog: true });
    await handleBackgroundMessage(click, { ...top, frameId: 2 });
    expect(await getPendingConsent(3)).toBeNull();

    await handleBackgroundMessage({ ...click, choice: 'maybe' } as unknown as typeof click, top);
    expect(await getPendingConsent(3)).toBeNull();

    await handleBackgroundMessage(click, top);
    await handleTabRemoved(3);
    expect(await getPendingConsent(3)).toBeNull();
  });
});
