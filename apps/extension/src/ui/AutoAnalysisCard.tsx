import { useEffect, useState } from 'react';
import { Button, Card, InsetCard, Toggle } from '@specter/ui';
import { PROVIDERS } from '../aiConnect';
import { readAutoUsage } from '../autoAnalysis';
import type { SpecterPrefs } from '../prefs';
import { useSettings } from '../store/settings';

const BUDGETS = [10_000, 30_000, 60_000, 120_000];

/**
 * Automatic findings (Spec 15). On-device highlights are on by default and send nothing. Automatic AI
 * analysis sends detected agreements to the user's provider without a click, so it needs an explicit
 * opt-in that says what leaves the device, and a daily token budget.
 */
export function AutoAnalysisCard({
  prefs,
  update,
}: {
  prefs: SpecterPrefs;
  update: (patch: Partial<SpecterPrefs>) => Promise<void>;
}) {
  const providerId = useSettings((s) => s.providerId);
  const provider = PROVIDERS.find((p) => p.id === providerId) ?? null;
  const [asking, setAsking] = useState(false);
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    void readAutoUsage().then(setUsed);
  }, [prefs.autoAnalyze]);

  return (
    <Card>
      <h3 className="mb-2 text-h4 font-semibold">Automatic findings</h3>
      <Toggle
        label="Highlight clauses as I browse"
        description="When Specter detects an agreement, it marks clauses about renewal, refunds, cancellation, data sharing and disputes right away. Rules on this device; nothing is sent."
        checked={prefs.autoHighlights}
        onChange={(next) => void update({ autoHighlights: next })}
      />
      <div className="mt-4">
        <Toggle
          label="Analyze automatically with AI"
          description={
            provider
              ? `Sends the clauses of each detected agreement to ${provider.label} without a click, then shows verified findings on the page.`
              : 'Connect an AI model first (key icon).'
          }
          checked={prefs.autoAnalyze}
          disabled={!provider && !prefs.autoAnalyze}
          onChange={(next) => {
            if (next) setAsking(true);
            else void update({ autoAnalyze: false });
          }}
        />
      </div>
      {asking ? (
        <InsetCard className="mt-3">
          <p className="text-small font-semibold text-fg">Before you turn this on</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-small text-muted">
            <li>
              On every page where Specter detects terms, a privacy policy or a sign-up agreement, the clauses that may
              matter go to {provider?.label ?? 'your provider'}, with your key. No preview is shown first.
            </li>
            <li>Only agreements, never ordinary pages. Excluded and paused sites are never read.</li>
            <li>Each agreement is sent once per version during this browser session.</li>
            <li>It stops for the day when the daily budget below is used up. Your provider may charge for it.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setAsking(false);
                void update({ autoAnalyze: true });
              }}
            >
              Turn on
            </Button>
            <Button variant="quiet" onClick={() => setAsking(false)} autoFocus>
              Not now
            </Button>
          </div>
        </InsetCard>
      ) : null}
      {prefs.autoAnalyze ? (
        <div className="mt-3">
          <label htmlFor="auto-budget" className="block text-small font-semibold text-fg">
            Daily budget for automatic analysis
          </label>
          <select
            id="auto-budget"
            value={prefs.autoAnalyzeDailyTokens}
            onChange={(e) => void update({ autoAnalyzeDailyTokens: Number(e.target.value) })}
            className="mt-1 min-h-[44px] w-full rounded-control border border-line bg-inset px-3 text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
          >
            {BUDGETS.map((b) => (
              <option key={b} value={b}>
                About {b.toLocaleString()} tokens a day
              </option>
            ))}
          </select>
          <p className="mt-1 text-caption text-muted">
            {used === null ? '' : `Used today: about ${used.toLocaleString()} tokens. `}Pressing Analyze yourself is not
            counted.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
