import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Button,
  Card,
  Chip,
  Icon,
  IconButton,
  PanelHeader,
  PanelNav,
  Segmented,
  Toggle,
  type PanelTab,
} from '@specter/ui';
import { DEFAULT_EXCLUDED_DOMAINS, shouldAnalyze } from '@specter/core';
import { useSidePanel, type SidePanelTab } from '../../src/store/sidepanel';
import { parseOpenFinding, takePendingFinding } from '../../src/openFinding';
import { openHelp, openTab } from '../../src/nav';
import { getPrefs, onPrefsChanged, setPrefs, type SpecterPrefs } from '../../src/prefs';
import { ExcludedSites } from '../../src/ui/ExcludedSites';
import { PossessedWarning } from '../../src/ui/PossessedWarning';
import { AutoAnalysisCard } from '../../src/ui/AutoAnalysisCard';
import { sendToTab } from '../../src/messaging';
import { DataSection } from '../../src/ui/DataSection';
import { resetTips } from '../../src/tips';
import { useMotionLevel } from '../../src/ui/motion';
import { PageTab } from './PageTab';
import { FindingsTab } from './FindingsTab';
import { AskTab } from './AskTab';
import { AiConnectivity } from './AiConnectivity';

type NavId = SidePanelTab | 'history';

const TABS: PanelTab<NavId>[] = [
  { id: 'page', label: 'Page', icon: 'page' },
  { id: 'findings', label: 'Findings', icon: 'list' },
  { id: 'ask', label: 'Ask', icon: 'chat' },
  { id: 'history', label: 'History', icon: 'history' },
];

/**
 * Side panel shell (design steering 6C): header, scrolling body, bottom nav.
 * History opens the Graveyard in a new tab and leaves the panel as it was.
 * Tab bodies stay mounted while hidden, so each keeps its state.
 */
export default function App() {
  const tab = useSidePanel((s) => s.tab);
  const drill = useSidePanel((s) => s.drill);
  const setTab = useSidePanel((s) => s.setTab);
  const openDrill = useSidePanel((s) => s.openDrill);
  const back = useSidePanel((s) => s.back);
  const motion = useMotionLevel();
  // 120 ms tab fade, none under Quiet or reduced motion, none until the setting is known.
  const fade = motion && motion !== 'quiet' ? 'sv-tab-in' : '';

  // "Open in Specter" on the page shows that finding in the Findings tab. When the click opened this panel,
  // the finding is handed over through session storage (src/openFinding.ts).
  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(async ([t]) => {
      if (t?.id === undefined) return;
      const pending = await takePendingFinding(t.id);
      if (pending) useSidePanel.getState().focusFinding({ id: pending.id, card: pending.card, section: pending.section });
    });
    const listener = (raw: unknown, sender: chrome.runtime.MessageSender) => {
      const m = raw as { type?: string; id?: unknown };
      if (m.type === 'focus-finding' && typeof m.id === 'string') useSidePanel.getState().focusFinding({ id: m.id });
      const tabId = sender.tab?.id;
      if (m.type === 'open-finding' && tabId !== undefined) {
        const pending = parseOpenFinding(raw, tabId);
        if (pending) useSidePanel.getState().focusFinding({ id: pending.id, card: pending.card, section: pending.section });
        // The background also stored it for a closed panel; this panel is open, so drop it.
        window.setTimeout(() => void takePendingFinding(tabId), 1000);
      }
      return false;
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  const onNav = (id: NavId) => {
    if (id === 'history') openTab('graveyard');
    else setTab(id);
  };

  return (
    // Fixed to the panel: only the body scrolls, so the header and the bottom nav never move.
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-bg text-fg">
      {drill ? (
        <DrillIn title={drill === 'settings' ? 'Settings' : 'AI connectivity'} onBack={back} animate={fade !== ''}>
          {drill === 'settings' ? <SettingsBody /> : <AiConnectivity />}
        </DrillIn>
      ) : (
        <PanelHeader
          actions={
            <>
              <IconButton label="AI connectivity" onClick={() => openDrill('ai')}>
                <Icon name="key" />
              </IconButton>
              <IconButton label="Settings and profile" onClick={() => openDrill('settings')}>
                <Icon name="user" />
              </IconButton>
            </>
          }
        />
      )}
      <main id="panel-body" className="min-h-0 flex-1 overflow-y-auto px-4 pt-4" hidden={drill !== null}>
        <section hidden={tab !== 'page'} aria-label="Page" className={`pb-4 ${fade}`}>
          <PageTab />
        </section>
        <section hidden={tab !== 'findings'} aria-label="Findings" className={`pb-4 ${fade}`}>
          <FindingsTab />
        </section>
        {/* Fills the body so the Ask composer sits at the bottom even when the thread is short. A display class
            only when shown, so it never overrides `hidden`. */}
        <section hidden={tab !== 'ask'} aria-label="Ask" className={`${tab === 'ask' ? 'flex min-h-full flex-col' : ''} ${fade}`}>
          <AskTab />
        </section>
      </main>
      {drill ? null : (
        <div className="shrink-0">
          <PanelNav tabs={TABS} active={tab} onChange={onNav} />
        </div>
      )}
    </div>
  );
}

function DrillIn({
  title,
  onBack,
  animate,
  children,
}: {
  title: string;
  onBack: () => void;
  animate: boolean;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  // Drill-in screens move focus to the screen heading (design steering section 9).
  useEffect(() => {
    const h = wrap.current?.querySelector('h2') as HTMLElement | null;
    h?.setAttribute('tabindex', '-1');
    h?.focus();
  }, [title]);
  return (
    <>
      <div ref={wrap} className="shrink-0">
        <PanelHeader title={title} onBack={onBack} />
      </div>
      <div className={`min-h-0 flex-1 overflow-y-auto p-4 ${animate ? 'sv-drill-in' : ''}`}>{children}</div>
    </>
  );
}

const EFFECT_OPTIONS: { value: SpecterPrefs['effectLevel']; label: string }[] = [
  { value: 'possessed', label: 'Possessed' },
  { value: 'immersive', label: 'Immersive' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'quiet', label: 'Quiet' },
];

const EFFECT_NOTE: Record<SpecterPrefs['effectLevel'], string> = {
  possessed:
    'Fires the moment a serious clause is found: the page drains to grey, lightning flashes, hands reach for the button and a voice whispers the clause.',
  immersive: 'Edge shading, pulsing outlines and ghosts that drift once during a moment of agreement.',
  subtle: 'Outlines pulse once and a ghost marker rises beside each clause. Recommended.',
  quiet: 'Outlines and ghost markers stay still. Nothing moves.',
};


/**
 * Settings drill-in (Spec 6 task 16; design steering 6C). Reads and writes the chrome.storage preferences
 * the page reads, so a change reaches the next analysis and the next page load. Built-in excluded sites
 * cannot be removed.
 */
function SettingsBody() {
  const [prefs, setLocal] = useState<SpecterPrefs | null>(null);
  const [tabInfo, setTabInfo] = useState<{ id: number; host: string | null } | null>(null);
  const [tipsReset, setTipsReset] = useState(false);
  const [askPossessed, setAskPossessed] = useState(false);

  // Follow changes made by the excluded sites editor and other surfaces.
  useEffect(() => onPrefsChanged(setLocal), []);

  useEffect(() => {
    void getPrefs().then(setLocal);
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
      if (t?.id === undefined) return;
      let host: string | null = null;
      try {
        host = t.url ? new URL(t.url).hostname : null;
      } catch {
        host = null;
      }
      setTabInfo({ id: t.id, host });
    });
  }, []);

  if (!prefs) {
    return (
      <p className="text-muted" aria-live="polite">
        Loading settings.
      </p>
    );
  }

  const update = async (patch: Partial<SpecterPrefs>) => {
    setLocal(await setPrefs(patch));
  };

  const builtIn: string[] = [...DEFAULT_EXCLUDED_DOMAINS];
  const host = tabInfo?.host ?? null;
  const siteBuiltIn = host !== null && !shouldAnalyze(host, builtIn);
  const siteExcluded = host !== null && !shouldAnalyze(host, prefs.excludedDomains);
  const sitePaused = host !== null && prefs.pausedDomains.includes(host);

  const toggleSite = async (on: boolean) => {
    if (!host) return;
    const rest = prefs.pausedDomains.filter((d) => d !== host);
    await update({ pausedDomains: on ? rest : [...rest, host] });
    // Pausing stops the markers and outline already on this page. Detection stops on the next load.
    if (!on && tabInfo) void sendToTab(tabInfo.id, { type: 'clear-highlight' });
  };


  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-fg">No account. Everything stays on this device.</p>
          <Chip variant="ok">Private</Chip>
        </div>
      </Card>

      <Card>
        <h3 className="mb-2 text-h4 font-semibold">Appearance</h3>
        <p className="mb-2 text-small text-muted">Effect level</p>
        <Segmented
          label="Effect level"
          options={EFFECT_OPTIONS}
          value={prefs.effectLevel}
          onChange={(v) => {
            // Possessed needs an explicit yes after its warning.
            if (v === 'possessed' && prefs.effectLevel !== 'possessed') setAskPossessed(true);
            else {
              setAskPossessed(false);
              void update({ effectLevel: v });
            }
          }}
        />
        {askPossessed ? (
          <div className="mt-3">
            <PossessedWarning
              onAccept={() => {
                setAskPossessed(false);
                void update({ effectLevel: 'possessed', possessedSound: true, possessedWhisper: true, possessedFlashes: true });
              }}
              onCancel={() => setAskPossessed(false)}
            />
          </div>
        ) : null}
        <p className="mt-2 text-caption text-muted">{EFFECT_NOTE[prefs.effectLevel]}</p>
        {prefs.effectLevel === 'possessed' ? (
          <div className="mt-4 space-y-3">
            <Toggle
              label="Flashing lights"
              description="White lightning, under three flashes a second. Turn off if flashing light bothers you."
              checked={prefs.possessedFlashes}
              onChange={(next) => void update({ possessedFlashes: next })}
            />
            <Toggle
              label="Sound"
              description="A stinger, a heartbeat and a low drone. Browsers only allow sound after you have clicked or typed on the page."
              checked={prefs.possessedSound}
              onChange={(next) => void update({ possessedSound: next })}
            />
            <Toggle
              label="Whisper the clause"
              description="Your device's own voice reads the warning aloud. Nothing is sent."
              checked={prefs.possessedWhisper}
              onChange={(next) => void update({ possessedWhisper: next })}
            />
          </div>
        ) : (
          <div className="mt-4">
            <Toggle
              label="Sound during Possession"
              description={
                prefs.effectLevel === 'immersive'
                  ? 'One soft tone, under a second, when Specter warns you at the moment of agreement.'
                  : 'Immersive and Possessed only.'
              }
              checked={prefs.possessionSound && prefs.effectLevel === 'immersive'}
              disabled={prefs.effectLevel !== 'immersive'}
              onChange={(next) => void update({ possessionSound: next })}
            />
          </div>
        )}
        <div className="mt-4">
          <Toggle
            label="Respect system reduced motion"
            description="When your system asks for reduced motion, Specter uses the Quiet look. Turn this off to keep the effect level you chose."
            checked={prefs.respectReducedMotion}
            onChange={(next) => void update({ respectReducedMotion: next })}
          />
        </div>
        <p className="mt-3 text-caption text-muted">Theme: dark. Light theme later.</p>
      </Card>

      <Card>
        <h3 className="mb-2 text-h4 font-semibold">This site</h3>
        {host === null ? (
          <p className="text-small text-muted">Open a web page to change Specter's settings for that site.</p>
        ) : siteBuiltIn ? (
          <p className="text-small text-muted">
            <span className="font-mono text-fg">{host}</span> is excluded by default (banks, health and email).
            Specter does not read these sites.
          </p>
        ) : siteExcluded ? (
          <p className="text-small text-muted">
            <span className="font-mono text-fg">{host}</span> is on your excluded list. Remove it below to turn Specter
            on here.
          </p>
        ) : (
          <Toggle
            label="Specter on this site"
            description={`${host}. Changes apply when the page next loads.`}
            checked={!sitePaused}
            onChange={(next) => void toggleSite(next)}
          />
        )}
      </Card>

      <Card>
        <ExcludedSites />
      </Card>

      <AutoAnalysisCard prefs={prefs} update={update} />

      <Card>
        <Toggle
          label="Read linked policies automatically"
          description="When you analyze a page that only links to its terms, Specter opens that one page without your cookies. Nothing is stored."
          checked={prefs.readLinkedPolicies}
          onChange={(next) => void update({ readLinkedPolicies: next })}
        />
      </Card>

      <Card>
        <h3 className="mb-2 text-h4 font-semibold">Your data</h3>
        <DataSection compact />
      </Card>

      <Card>
        <p className="text-small text-muted">Site access is in Options.</p>
        <Button className="mt-3" variant="secondary" onClick={() => openTab('options')}>
          Open Options
        </Button>
      </Card>

      <nav aria-label="About Specter" className="pt-1">
        <ul className="flex flex-wrap gap-x-4">
          {(
            [
              ['whats-new', "What's new"],
              ['privacy', 'Privacy'],
              ['help', 'Help'],
              ['disclaimer', 'Disclaimer'],
            ] as const
          ).map(([route, label]) => (
            <li key={route}>
              <button
                type="button"
                onClick={() => void openHelp(route)}
                className="min-h-[44px] text-small text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-caption text-muted">Version {chrome.runtime.getManifest().version}</p>
        <button
          type="button"
          onClick={() => void resetTips().then(() => setTipsReset(true))}
          className="min-h-[44px] text-small text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
        >
          Show tips again
        </button>
        {tipsReset ? (
          <p className="text-caption text-fg" role="status">
            Tips will show again.
          </p>
        ) : null}
      </nav>
    </div>
  );
}
