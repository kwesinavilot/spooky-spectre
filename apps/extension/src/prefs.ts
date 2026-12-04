// Subpath import: this file is bundled into the content script (NFR-03).
import { DEFAULT_EXCLUDED_DOMAINS } from '@specter/core/privacy';
import type { EffectLevel } from '@specter/core/schema';

/**
 * Preferences the content script and background worker need. They live in
 * chrome.storage.local because content scripts cannot read the extension's
 * IndexedDB (Dexie). Nothing here is page content.
 */
export interface SpecterPrefs {
  /** Built-in plus user-added excluded domains (banks, health, email by default). */
  excludedDomains: string[];
  /** Sites the user paused from the popup while background detection is on. */
  pausedDomains: string[];
  /** One-time consent to read linked policies automatically (Spec 2 requirements section 8). */
  readLinkedPolicies: boolean;
  /** Effect level, readable by the overlay (design steering section 5). Possessed is opt-in (Spec 15). */
  effectLevel: EffectLevel;
  /** Wait for a Send press after a preview, before each analysis. Off by default: Analyze is the action. */
  previewBeforeSending: boolean;
  /** Version of the preview default. Bumped when the default changes, so the change reaches saved profiles once. */
  previewVersion: number;
  /** List cookie banner choices on-device. */
  detectCookieBanners: boolean;
  /** Offer to log consent choices that Specter clearly observes. */
  offerConsentLog: boolean;
  /** Set when onboarding finishes or is skipped. */
  onboardingComplete: boolean;
  /** Model the user chose for the connected provider. Empty means none chosen; AI does not run. */
  aiModel: string;
  /** Model ids the provider listed at the last successful test, and which provider they came from. */
  aiModelList: string[];
  aiModelProvider: string;
  /** When the last successful connection test ran (ISO time), or null. */
  aiLastTestAt: string | null;
  /** Reuse results for the same agreement and model during this browser session. Off by default. */
  cacheAnalysis: boolean;
  /** Tokens of agreement text allowed per analysis or question. See TOKEN_BUDGET_* below. */
  tokenBudget: number;
  /** Honour the system's reduced-motion setting by showing the Quiet look. On by default. */
  respectReducedMotion: boolean;
  /** One soft tone at the start of Possession, Immersive only. Off by default (design steering 5.3). */
  possessionSound: boolean;
  /**
   * Possessed mode (Spec 15). Each part can be turned off on its own; all are on once the user has chosen
   * Possessed and accepted its warning. Possessed never starts without that confirmation.
   */
  possessedSound: boolean;
  possessedWhisper: boolean;
  possessedFlashes: boolean;
  /** Mark likely clauses on the page as soon as an agreement is detected, on the device. On by default. */
  autoHighlights: boolean;
  /**
   * Send detected agreements to the AI provider without a click (Spec 15). Off until the user opts in and
   * accepts the one-time consent.
   */
  autoAnalyze: boolean;
  /** Tokens automatic analysis may use per day, across all sites. Manual analysis is not counted. */
  autoAnalyzeDailyTokens: number;
}

/** Token budget bounds for the AI settings slider (about 4 characters per token). */
export const TOKEN_BUDGET_MIN = 1000;
export const TOKEN_BUDGET_MAX = 8000;
export const TOKEN_BUDGET_DEFAULT = 3000;

export const DEFAULT_PREFS: SpecterPrefs = {
  excludedDomains: [...DEFAULT_EXCLUDED_DOMAINS],
  pausedDomains: [],
  readLinkedPolicies: false,
  effectLevel: 'subtle',
  previewBeforeSending: false,
  previewVersion: 2,
  detectCookieBanners: true,
  offerConsentLog: false,
  onboardingComplete: false,
  aiModel: '',
  aiModelList: [],
  aiModelProvider: '',
  aiLastTestAt: null,
  cacheAnalysis: false,
  tokenBudget: TOKEN_BUDGET_DEFAULT,
  respectReducedMotion: true,
  possessionSound: false,
  possessedSound: true,
  possessedWhisper: true,
  possessedFlashes: true,
  autoHighlights: true,
  autoAnalyze: false,
  autoAnalyzeDailyTokens: 30_000,
};

const KEY = 'specterPrefs';

export async function getPrefs(): Promise<SpecterPrefs> {
  const stored = (await chrome.storage.local.get(KEY))[KEY] as Partial<SpecterPrefs> | undefined;
  const merged = { ...DEFAULT_PREFS, ...stored };
  // One-time reset: earlier onboarding saved the preview on, which made every analysis wait for a Send.
  if (stored && stored.previewVersion !== DEFAULT_PREFS.previewVersion) {
    merged.previewBeforeSending = DEFAULT_PREFS.previewBeforeSending;
    merged.previewVersion = DEFAULT_PREFS.previewVersion;
    await chrome.storage.local.set({ [KEY]: merged });
  }
  const budget = Math.min(TOKEN_BUDGET_MAX, Math.max(TOKEN_BUDGET_MIN, Math.round(merged.tokenBudget)));
  return { ...merged, tokenBudget: Number.isFinite(budget) ? budget : TOKEN_BUDGET_DEFAULT };
}

export async function setPrefs(patch: Partial<SpecterPrefs>): Promise<SpecterPrefs> {
  const next = { ...(await getPrefs()), ...patch };
  await chrome.storage.local.set({ [KEY]: next });
  return next;
}

/** Domains Specter must not read: excluded plus paused. */
export function blockedDomains(prefs: SpecterPrefs): string[] {
  return [...prefs.excludedDomains, ...prefs.pausedDomains];
}

export function onPrefsChanged(cb: (prefs: SpecterPrefs) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[KEY]) cb({ ...DEFAULT_PREFS, ...(changes[KEY].newValue ?? {}) });
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
