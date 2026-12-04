import { onMessage } from '../src/messaging';
import {
  handleBackgroundMessage,
  handlePermissionsChanged,
  handleTabRemoved,
  handleTabUpdated,
} from '../src/backgroundHandlers';
import { syncRegistrations } from '../src/access';
import { onPrefsChanged } from '../src/prefs';
import { handleReminderAlarm, reminderIdFromNotification, syncReminders } from '../src/reminders';
import { parseOpenFinding, PENDING_KEY } from '../src/openFinding';

export default defineBackground(() => {
  // The toolbar icon opens the popup (design steering 6B), which opens the side
  // panel. Turn off the older "open the panel on click" behavior, which Chrome
  // remembers between sessions.
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});

  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
      chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    }
    void syncRegistrations();
    void syncReminders();
  });
  chrome.runtime.onStartup.addListener(() => {
    void syncRegistrations();
    // Reminders that came due while the browser was closed are shown now (Spec 11).
    void syncReminders();
  });

  // Reminders (Spec 11): one alarm per reminder, one notification when it fires.
  chrome.alarms.onAlarm.addListener((alarm) => void handleReminderAlarm(alarm.name));
  chrome.notifications.onClicked.addListener((id) => {
    if (!reminderIdFromNotification(id)) return;
    chrome.notifications.clear(id);
    void chrome.tabs.create({ url: chrome.runtime.getURL('graveyard.html#reminders') });
  });

  // Keep the registered detection script in line with granted permissions,
  // including access revoked from Chrome's own settings (FR-ACC-05).
  chrome.permissions.onAdded.addListener(() => void handlePermissionsChanged());
  chrome.permissions.onRemoved.addListener(() => void handlePermissionsChanged());
  // Excluded or paused sites changed: update the script's excludeMatches.
  onPrefsChanged(() => void syncRegistrations());

  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => void handleTabUpdated(tabId, changeInfo));
  chrome.tabs.onRemoved.addListener((tabId) => void handleTabRemoved(tabId));

  // "Open in Specter" on the page. sidePanel.open must be called while the click's user gesture is still
  // on this synchronous stack, so nothing is awaited before it.
  chrome.runtime.onMessage.addListener((raw, sender) => {
    const tab = sender.tab;
    if (tab?.id === undefined) return false;
    const pending = parseOpenFinding(raw, tab.id);
    if (!pending) return false;
    chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
    void chrome.storage.session.set({ [PENDING_KEY]: pending });
    return false;
  });

  onMessage((message, sender) => handleBackgroundMessage(message, sender));
});
