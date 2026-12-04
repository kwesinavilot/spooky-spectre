import { useEffect, useRef, useState } from 'react';
import type { ClauseFinding, ExtractedDocument, SavePlan } from '@specter/core';
import { Button, Card, Chip, InsetCard, SourceQuote } from '@specter/ui';
import { sortFindings, useFindings, type AnalysisMode, type ImpactFilter } from '../../src/findingsStore';
import { saveSnapshot } from '../../src/graveyard';
import { openChanges, openGraveyard, openHelp } from '../../src/nav';
import { ConsentForm } from '../../src/ui/ConsentForm';
import { CoachMark } from '../../src/ui/CoachMark';
import { Resurrection } from '../../src/ui/Resurrection';
import type { PreviousVersion } from '../../src/versions';
import { ANALYSIS_MESSAGE, CATEGORY_LABEL, coverageLabel } from '../../src/labels';
import { showOnPage, type ShowResult } from '../../src/showOnPage';
import { useSidePanel, type FocusRequest } from '../../src/store/sidepanel';
import { loadAutoFindings } from '../../src/autoFindings';

const IMPACT: Record<ClauseFinding['concern'], { label: string; chip: 'high' | 'medium' | 'neutral'; card: 'high' | 'medium' | 'default' }> = {
  high: { label: 'High impact', chip: 'high', card: 'high' },
  medium: { label: 'Medium impact', chip: 'medium', card: 'medium' },
  low: { label: 'Low impact', chip: 'neutral', card: 'default' },
};

const SHOW_NOTICE: Record<ShowResult, string | null> = {
  found: null,
  missing: "Live highlighting isn't available. Showing the saved passage.",
  stale: 'This agreement came from another tab. Run analysis again on this page.',
  no_tab: 'No tab is open to show this on.',
};

const FILTERS: { id: ImpactFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

/**
 * Findings tab (design steering section 4 and 6C). Shows only verified
 * findings. Each card carries its quote, section and evidence label. Nothing
 * here is claimed as safe: an empty list only means nothing was found in
 * what Specter could read.
 */
export function FindingsTab() {
  const { doc, tabId, mode, failure, findings, rejected, candidateCount, filter, dismissed, setFilter, dismiss, previous } =
    useFindings();
  const [notice, setNotice] = useState<string | null>(null);
  const focus = useSidePanel((s) => s.focus);
  /** The popover's card, kept when the panel opened without the analysis that made it. */
  const [fromPage, setFromPage] = useState<FocusRequest | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const triedAuto = useRef<string | null>(null);

  // "Open in Specter": bring the finding into view, expanded and focused. Without the analysis (the panel
  // was closed, so its findings are gone), show the popover's card instead.
  useEffect(() => {
    if (!focus) return;
    const known = doc ? findings.some((f) => f.id === focus.id) : false;
    // A newly opened panel: the page may hold automatic findings that include this one. Try once.
    if (!known && triedAuto.current !== focus.id) {
      triedAuto.current = focus.id;
      void chrome.tabs.query({ active: true, currentWindow: true }).then(async ([t]) => {
        const n = t?.id !== undefined ? await loadAutoFindings(t.id) : 0;
        // Nothing came back: let the effect run again and fall back to the popover's card.
        if (n === 0) useSidePanel.getState().focusFinding({ ...focus });
      });
      return;
    }
    if (!known) {
      if (focus.card) setFromPage(focus);
      useSidePanel.getState().clearFocus();
      return;
    }
    setFromPage(null);
    if (filter !== 'all') setFilter('all');
    const id = focus.id;
    setRevealId(id);
    useSidePanel.getState().clearFocus();
    // After the tab and filter have rendered.
    window.setTimeout(() => {
      const card = document.getElementById(`finding-${id}`);
      card?.scrollIntoView({ block: 'start' });
      card?.querySelector<HTMLElement>('button[aria-expanded]')?.focus();
    }, 50);
  }, [focus, doc, findings, filter, setFilter]);

  if (!doc) {
    return (
      <div className="space-y-3">
        <h3 className="text-h3 font-semibold">Findings</h3>
        {fromPage?.card ? (
          <Card variant="medium">
            <p className="text-caption font-semibold uppercase tracking-wide text-muted">From the page</p>
            <div className="mt-2 flex items-start justify-between gap-2">
              <h4 className="text-h4 font-semibold text-fg">{fromPage.card.title}</h4>
              <Chip variant={fromPage.card.impact.startsWith('High') ? 'high' : fromPage.card.impact.startsWith('Medium') ? 'medium' : 'neutral'}>
                {fromPage.card.impact}
              </Chip>
            </div>
            {fromPage.card.sentence ? <p className="mt-1 text-small text-muted">{fromPage.card.sentence}</p> : null}
            {fromPage.section ? <p className="mt-2 text-caption text-muted">§ {fromPage.section}</p> : null}
            <p className="mt-3 text-small text-fg">
              The analysis behind this marker closed with the side panel. Analyze the agreement again to see the full
              finding, its quote and its actions.
            </p>
            <Button className="mt-3" variant="secondary" onClick={() => useSidePanel.getState().setTab('page')}>
              Go to the Page tab
            </Button>
          </Card>
        ) : (
          <Card>
            <p className="text-muted">Nothing has been analyzed yet. Open the Page tab and press Analyze agreement.</p>
          </Card>
        )}
      </div>
    );
  }

  const coverage = coverageLabel(doc.completeness);
  const live = sortFindings(findings).filter((f) => !dismissed.includes(f.id));
  const shown = live.filter((f) => filter === 'all' || f.concern === filter);
  const countOf = (id: ImpactFilter) => (id === 'all' ? live.length : live.filter((f) => f.concern === id).length);

  return (
    <div className="space-y-3">
      <Card variant={coverage.complete ? 'default' : 'medium'}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Chip variant={coverage.complete ? 'ok' : 'medium'}>{coverage.text}</Chip>
          {mode === 'limited' ? <Chip>Limited · on-device only</Chip> : null}
          {mode === 'rules' ? <Chip>Found on device</Chip> : null}
        </div>
        {mode === 'rules' ? (
          <p className="mb-2 text-small text-muted">
            Found automatically by rules on this device. Every quote is exact; nothing was sent. Analyze agreement for a
            fuller reading.
          </p>
        ) : null}
        <h3 className="text-h3 font-semibold">{doc.title || 'Untitled agreement'}</h3>
        <SaveSnapshot key={doc.documentHash} doc={doc} findings={findings} mode={mode} previous={previous} />
      </Card>

      {previous ? (
        <Resurrection
          previous={previous}
          nowLabel="Now · on this page"
          compareHint="Save snapshot to keep this version, then compare the two in the Graveyard."
        />
      ) : null}

      {mode === 'limited' ? (
        <LimitedCard failure={failure} candidateCount={candidateCount} />
      ) : null}

      {mode === 'ai' || mode === 'rules' ? (
        <>
          {live.length > 0 ? <CoachMark id="findings-show" /> : null}
          <div role="group" aria-label="Filter by impact" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={
                  'min-h-[44px] rounded-full border px-3 text-small font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost ' +
                  (filter === f.id ? 'border-ghost text-ghost' : 'border-line text-muted')
                }
              >
                {f.label} ({countOf(f.id)})
              </button>
            ))}
          </div>

          {notice ? (
            <Card variant="medium">
              <p className="text-small text-fg" role="status">
                {notice}
              </p>
            </Card>
          ) : null}

          {live.length === 0 ? (
            <Card>
              <p className="text-fg">No clauses of concern were found in what Specter could read.</p>
              <p className="mt-1 text-small text-muted">
                {coverage.complete ? 'The whole agreement was read.' : 'Part of the agreement could not be read.'}
              </p>
            </Card>
          ) : null}

          {shown.map((f) => (
            <div key={f.id} id={`finding-${f.id}`} className="scroll-mt-4">
              <FindingCard
                finding={f}
                doc={doc}
                tabId={tabId}
                reveal={revealId === f.id}
                onDismiss={() => dismiss(f.id)}
                onNotice={(text) => setNotice(text)}
              />
            </div>
          ))}

          <p className="text-caption text-muted">
            Quotes verified: {findings.length} of {findings.length + rejected}.
            {rejected > 0 ? ` ${rejected} drafted ${rejected === 1 ? 'point' : 'points'} failed the quote check and ${rejected === 1 ? 'is' : 'are'} not shown.` : ''}
          </p>
        </>
      ) : null}

      <InsetCard>
        <p className="text-caption text-muted">
          Informational assistance, not legal advice.{' '}
          <button
            type="button"
            onClick={() => void openHelp('disclaimer')}
            className="min-h-[44px] text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
          >
            Read the disclaimer
          </button>
        </p>
      </InsetCard>
    </div>
  );
}

function LimitedCard({ failure, candidateCount }: { failure: string | null; candidateCount: number }) {
  const message = ANALYSIS_MESSAGE[(failure ?? 'no_provider') as keyof typeof ANALYSIS_MESSAGE];
  const sentNothing = failure === null || failure === 'no_provider' || failure === 'no_key';
  return (
    <Card>
      <h4 className="text-h4 font-semibold">Clause findings need an AI model</h4>
      <p className="mt-1 text-small text-muted">{message}</p>
      <p className="mt-2 text-small text-fg">
        Specter screened {candidateCount} {candidateCount === 1 ? 'section' : 'sections'} that may hold clauses.
        {sentNothing ? ' Nothing has been sent.' : ''}
      </p>
      {failure === 'no_provider' || failure === 'no_key' || failure === 'invalid_key' ? (
        <Button className="mt-3" variant="secondary" onClick={() => useSidePanel.getState().openDrill('ai')}>
          AI connectivity
        </Button>
      ) : null}
    </Card>
  );
}

function FindingCard({
  finding,
  doc,
  tabId,
  reveal,
  onDismiss,
  onNotice,
}: {
  finding: ClauseFinding;
  doc: ExtractedDocument;
  tabId: number | null;
  reveal: boolean;
  onDismiss: () => void;
  onNotice: (text: string | null) => void;
}) {
  const [open, setOpen] = useState(true);
  // Opened from the page: make sure the card is expanded.
  useEffect(() => {
    if (reveal) setOpen(true);
  }, [reveal]);
  const section = doc.sections.find((s) => s.id === finding.evidence.sectionId);
  const impact = IMPACT[finding.concern];
  const quote = finding.evidence.exactQuote;

  const show = async () => {
    const result = await showOnPage(finding, doc, tabId);
    onNotice(SHOW_NOTICE[result]);
  };

  return (
    <Card variant={impact.card}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-caption font-semibold uppercase tracking-wide text-muted">
          {CATEGORY_LABEL[finding.category]}
        </span>
        <Chip variant={impact.chip}>{impact.label}</Chip>
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="mt-2 block min-h-[44px] w-full rounded-control text-left text-h4 font-semibold text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
      >
        {finding.summary}
      </button>
      {open ? (
        <>
          <p className="text-small text-muted">{finding.implication}</p>
          <div className="mt-3">
            <SourceQuote text={quote} mark={[0, quote.length]} cite={section?.heading} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-caption text-muted">{section ? `§ ${section.heading}` : 'Section not listed'}</span>
            <Chip variant="ok">Source verified</Chip>
            {finding.source === 'rules' ? <Chip>Found on device</Chip> : null}
          </div>
          {finding.notStated.map((item, i) => (
            <p key={i} className="mt-2 text-caption text-muted">
              Not stated: {item}
            </p>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" onClick={show}>
              Show on page
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                useSidePanel.getState().askAbout(`Explain this clause: "${finding.evidence.exactQuote}"`, {
                  sectionId: finding.evidence.sectionId,
                  quote: finding.evidence.exactQuote,
                })
              }
            >
              Explain
            </Button>
            <Button variant="quiet" onClick={onDismiss}>
              Dismiss
            </Button>
          </div>
        </>
      ) : null}
    </Card>
  );
}

const SAVE_MESSAGE: Record<SavePlan['status'], string> = {
  saved: 'Saved to Graveyard.',
  updated: 'Saved to Graveyard. The findings were added to the version you saved before.',
  unchanged: 'No changes in the text since you saved this.',
};

/**
 * Save snapshot (Spec 8 R1). Nothing about the agreement is stored until this is pressed. After saving,
 * the user can open it in the Graveyard and record what they chose.
 */
function SaveSnapshot({
  doc,
  findings,
  mode,
  previous,
}: {
  doc: ExtractedDocument;
  findings: ClauseFinding[];
  mode: AnalysisMode;
  /** A saved, different version: after saving, the two can be compared (Spec 9). */
  previous: PreviousVersion | null;
}) {
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<SavePlan | null>(null);
  const [error, setError] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(false);
    try {
      // On-device findings are saved with the snapshot, labelled as not from AI.
      setPlan(await saveSnapshot({ doc, findings, analysis: mode === 'ai' ? 'ai' : 'limited' }));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const subject = doc.kind === 'cookie_banner' ? 'cookies' : 'agreement';

  return (
    <div className="mt-3">
      {!plan ? (
        <>
          <Button variant="secondary" onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving' : 'Save snapshot'}
          </Button>
          <p className="mt-2 text-caption text-muted">
            Keeps this text{mode !== 'limited' ? ' and its findings' : ''} on this device, so you can come back to it.
          </p>
        </>
      ) : (
        <InsetCard>
          <p className="text-small text-fg" role="status">
            {SAVE_MESSAGE[plan.status]}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {previous && plan.status === 'saved' && !plan.firstSave ? (
              <Button onClick={() => void openChanges(plan.agreement.id, previous.before.id, plan.version.id)}>
                Compare versions
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => void openGraveyard(plan.agreement.id)}>
              View
            </Button>
            {!recording && !recorded ? (
              <Button variant="quiet" onClick={() => setRecording(true)}>
                Record my choice
              </Button>
            ) : null}
          </div>
          {recorded ? (
            <p className="mt-2 text-caption text-fg" role="status">
              {recorded}
            </p>
          ) : null}
        </InsetCard>
      )}
      {error ? (
        <p className="mt-2 text-caption text-high-text" role="alert">
          Specter could not save this. Try again.
        </p>
      ) : null}
      {plan && recording ? (
        <div className="mt-3">
          <ConsentForm
            site={plan.agreement.domain}
            subject={subject}
            agreementId={plan.agreement.id}
            versionId={plan.version.id}
            onSaved={() => {
              setRecording(false);
              setRecorded('Your choice is in Consent history.');
            }}
            onCancel={() => setRecording(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
