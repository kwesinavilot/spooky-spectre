import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ASK_HISTORY_TURNS, askDocument, ProviderError, type AskTurn } from '@specter/ai';
import { retrieveForTurn, sectionAround, type PriorTurn, type RetrievedSection } from '@specter/core';
import { Button, Card, Chip, Icon, InsetCard } from '@specter/ui';
import { budgetChars } from '@specter/ai';
import { connectionFor } from '../../src/analysisRunner';
import { PROVIDERS } from '../../src/aiConnect';
import { getPrefs, TOKEN_BUDGET_DEFAULT } from '../../src/prefs';
import { useFindings } from '../../src/findingsStore';
import { ASK_MESSAGE, type AnalysisFailure } from '../../src/labels';
import { showExcerptOnPage } from '../../src/showOnPage';
import { CoachMark } from '../../src/ui/CoachMark';
import { CHANGE_QUESTION, changeSections, isChangeQuestion } from '../../src/versions';
import { useSettings } from '../../src/store/settings';
import { useSidePanel, type AskFocus } from '../../src/store/sidepanel';

const SUGGESTIONS = [
  'What happens when the trial ends?',
  'Can this company share my information?',
  'How do I cancel?',
];

interface Turn {
  id: number;
  question: string;
  status: 'pending' | 'answered' | 'chat' | 'unverified' | 'failed';
  answer?: string;
  /** Background that is not from the agreement, shown with its own label. */
  general?: string | null;
  notStated?: boolean;
  sources?: RetrievedSection[];
  followUps?: string[];
  failure?: AnalysisFailure;
}

let nextId = 1;

/**
 * Ask Specter (design steering 6C). Answers use only the sections of this
 * agreement that match the question, and each answer cites them. Before each
 * question the panel shows what would be sent. The conversation is kept in
 * memory and cleared when another agreement is analyzed.
 */
export function AskTab() {
  const doc = useFindings((s) => s.doc);
  const storedProvider = useSettings((s) => s.providerId);
  const provider = PROVIDERS.find((p) => p.id === storedProvider) ?? null;
  const docKey = doc?.documentHash ?? null;
  const tabId = useFindings((s) => s.tabId);
  const previous = useFindings((s) => s.previous);
  const askDraft = useSidePanel((s) => s.askDraft);
  const [sourceNotice, setSourceNotice] = useState<string | null>(null);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  /** The clause an Explain question is about, while its question is still the draft. */
  const [focus, setFocus] = useState<{ question: string; at: AskFocus } | null>(null);
  const [busy, setBusy] = useState(false);
  const [openSource, setOpenSource] = useState<string | null>(null);
  const [maxChars, setMaxChars] = useState(budgetChars(TOKEN_BUDGET_DEFAULT));

  useEffect(() => {
    setTurns([]);
    setOpenSource(null);
  }, [docKey]);

  const [model, setModel] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  // Keep the newest turn in view as the thread grows. Only the panel body scrolls.
  const lastStatus = turns.length > 0 ? `${turns.length}:${turns[turns.length - 1]!.status}` : '';
  useEffect(() => {
    if (!lastStatus) return;
    const body = end.current?.closest('#panel-body');
    body?.scrollTo({ top: body.scrollHeight });
  }, [lastStatus]);
  useEffect(() => {
    void getPrefs().then((p) => {
      setMaxChars(budgetChars(p.tokenBudget));
      setModel(p.aiModel);
    });
  }, [storedProvider]);

  // "Explain" on a finding fills the question box. The user reviews it and presses Ask.
  useEffect(() => {
    if (askDraft === null) return;
    setDraft(askDraft);
    const at = useSidePanel.getState().askFocus;
    setFocus(at ? { question: askDraft, at } : null);
    useSidePanel.getState().clearAskDraft();
  }, [askDraft]);

  /** Opens the cited passage in the panel and tries to show it on the live page. */
  const openCitation = async (turnId: number, s: RetrievedSection, isOpen: boolean) => {
    const key = `${turnId}:${s.id}`;
    setSourceNotice(null);
    if (isOpen) {
      setOpenSource(null);
      return;
    }
    setOpenSource(key);
    // A passage from the saved version is not on the page any more.
    if (s.id.startsWith('was:')) {
      setSourceNotice('This passage is from the version you saved. It is not on the page now.');
      return;
    }
    const result = await showExcerptOnPage(s, tabId);
    if (result !== 'found') setSourceNotice("Live highlighting isn't available. Showing the saved passage.");
  };

  // Answered turns, as retrieval and the model see them.
  const answered = turns.filter((t) => t.status === 'answered');
  const prior: PriorTurn[] = useMemo(
    () =>
      turns
        .filter((t) => t.status === 'answered')
        .map((t) => ({ question: t.question, citations: (t.sources ?? []).map((s) => s.id) })),
    [turns],
  );
  const history: AskTurn[] = answered.map((t) => ({
    question: t.question,
    answer: [t.answer, t.general].filter(Boolean).join('\n'),
  }));
  const historySent = Math.min(history.length, ASK_HISTORY_TURNS);

  // Follow-ups from the latest answer, else the starters. Never a question already asked.
  const asked = new Set(turns.map((t) => t.question.toLowerCase()));
  const latest = answered[answered.length - 1];
  const starters = previous ? [CHANGE_QUESTION, ...SUGGESTIONS] : SUGGESTIONS;
  const suggestions = (latest?.followUps?.length ? latest.followUps : starters).filter(
    (s) => !asked.has(s.toLowerCase()),
  );

  /**
   * Sections for one question. A question about change also gets the saved and current passages of each
   * changed section (Spec 9 R6), first, within the same budget.
   */
  const sectionsFor = useCallback(
    (q: string): RetrievedSection[] => {
      if (!doc) return [];
      // Explain on a finding: the clause's own section goes first, cut around the clause, then the best matches.
      if (focus && focus.question === q) {
        const own = sectionAround(doc, focus.at.sectionId, focus.at.quote, Math.floor(maxChars / 2));
        const used = own.reduce((n, s) => n + s.text.length, 0);
        const rest = retrieveForTurn(doc, q, prior, maxChars - used).filter((s) => !own.some((o) => o.id === s.id));
        return [...own, ...rest];
      }
      if (!previous || !isChangeQuestion(q)) return retrieveForTurn(doc, q, prior, maxChars);
      const changed = changeSections(previous, maxChars);
      const used = changed.reduce((n, s) => n + s.text.length, 0);
      const covered = new Set(changed.map((s) => s.id.replace(/^(was|now):/, '')));
      const rest = used < maxChars ? retrieveForTurn(doc, q, prior, maxChars - used).filter((s) => !covered.has(s.id)) : [];
      return [...changed, ...rest];
    },
    [doc, previous, prior, maxChars, focus],
  );

  // What would be sent for the question being typed. Computed on this device only.
  const plan = useMemo(() => (draft.trim() ? sectionsFor(draft) : []), [draft, sectionsFor]);
  const planChars = plan.reduce((n, s) => n + s.text.length, 0);

  const setTurn = (id: number, patch: Partial<Turn>) =>
    setTurns((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const ask = async (question: string) => {
    const q = question.trim();
    if (!doc || !q || busy) return;
    // No matching section is allowed: the answer can then only be "The terms do not say." plus background.
    const sections = sectionsFor(q);
    const sentHistory = history;

    const id = nextId++;
    setTurns((list) => [...list, { id, question: q, status: 'pending' }]);
    setDraft('');
    setFocus(null);
    setBusy(true);
    try {
      const conn = await connectionFor(provider?.id ?? null);
      if (!conn.ok) {
        setTurn(id, { status: 'failed', failure: conn.failure });
        return;
      }
      const out = await askDocument({
        provider: conn.provider,
        model: conn.model,
        apiKey: conn.apiKey,
        question: q,
        sections,
        history: sentHistory,
      });
      if (out.status === 'invalid_output') {
        setTurn(id, { status: 'failed', failure: 'invalid_output' });
      } else if (out.status === 'chat') {
        setTurn(id, { status: 'chat', answer: out.reply, followUps: out.followUps });
      } else if (out.status === 'unverified') {
        setTurn(id, { status: 'unverified', general: out.general, followUps: out.followUps });
      } else {
        setTurn(id, {
          status: 'answered',
          answer: out.answer,
          general: out.general,
          notStated: out.notStated,
          sources: sections.filter((s) => out.citations.includes(s.id)),
          followUps: out.followUps,
        });
      }
    } catch (err) {
      setTurn(id, { status: 'failed', failure: err instanceof ProviderError ? err.code : 'error' });
    } finally {
      setBusy(false);
    }
  };

  const retry = (turn: Turn) => {
    setTurns((list) => list.filter((t) => t.id !== turn.id));
    void ask(turn.question);
  };

  if (!doc) {
    return (
      <div className="space-y-3">
        <h3 className="text-h3 font-semibold">Ask Specter</h3>
        <Card>
          <p className="text-muted">Analyze an agreement first. Open the Page tab and press Analyze agreement.</p>
        </Card>
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="space-y-3">
        <h3 className="text-h3 font-semibold">Ask Specter</h3>
        <Card>
          <p className="text-fg">Connect an AI model to ask questions</p>
          <p className="mt-1 text-small text-muted">Answers use only the excerpts of this agreement.</p>
          <Button className="mt-3" variant="secondary" onClick={() => useSidePanel.getState().openDrill('ai')}>
            AI connectivity
          </Button>
        </Card>
        <p className="text-caption text-muted">Informational assistance, not legal advice.</p>
      </div>
    );
  }

  const inputId = 'ask-question';
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-h3 font-semibold">Ask Specter</h3>
        {model === '' ? (
          <button
            type="button"
            onClick={() => useSidePanel.getState().openDrill('ai')}
            className="min-h-[44px] rounded-full px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
          >
            <Chip variant="medium">Choose a model</Chip>
          </button>
        ) : (
          <Chip variant="ok">Connected</Chip>
        )}
      </div>
      {turns.length === 0 ? <CoachMark id="ask-cite" /> : null}
      <p className="truncate text-small text-muted">{doc.title || 'Untitled agreement'}</p>

      {turns.map((turn) => (
        <div key={turn.id} className="space-y-2">
          <div className="ml-auto max-w-[85%] rounded-[16px] border border-lavender bg-surface-2 px-3 py-2 text-body text-fg">
            {turn.question}
          </div>
          <Card>
            {turn.status === 'pending' ? (
              <p className="text-muted" aria-live="polite">
                Reading the agreement.
              </p>
            ) : null}

            {turn.status === 'failed' ? (
              <>
                <p className="text-fg" role="alert">
                  {ASK_MESSAGE[turn.failure ?? 'error']}
                </p>
                <Button className="mt-3" variant="secondary" onClick={() => retry(turn)} disabled={busy}>
                  Retry
                </Button>
              </>
            ) : null}

            {turn.status === 'chat' ? <p className="whitespace-pre-line text-body text-fg">{turn.answer}</p> : null}

            {turn.status === 'unverified' ? (
              <>
                <p className="text-body text-fg" role="status">
                  Specter could not check this answer against the agreement, so it is not shown. The reply did not point
                  to the sections it used.
                </p>
                {turn.general ? (
                  <div className="mt-3 rounded-[12px] border border-dashed border-lavender p-3">
                    <p className="text-caption font-semibold text-muted">General background · not from this agreement</p>
                    <p className="mt-1 whitespace-pre-line text-small text-fg">{turn.general}</p>
                  </div>
                ) : null}
                <Button className="mt-3" variant="secondary" onClick={() => retry(turn)} disabled={busy}>
                  Try again
                </Button>
              </>
            ) : null}

            {turn.status === 'answered' ? (
              <>
                <p className="whitespace-pre-line text-body text-fg">{turn.answer}</p>
                {turn.notStated ? (
                  <div className="mt-2">
                    <Chip variant="medium">Not stated</Chip>
                  </div>
                ) : null}
                {turn.general ? (
                  <div className="mt-3 rounded-[12px] border border-dashed border-lavender p-3">
                    <p className="text-caption font-semibold text-muted">General background · not from this agreement</p>
                    <p className="mt-1 whitespace-pre-line text-small text-fg">{turn.general}</p>
                  </div>
                ) : null}
                {turn.sources && turn.sources.length > 0 ? (
                  <div className="mt-3 flex flex-col gap-2">
                    {turn.sources.map((s) => {
                      const key = `${turn.id}:${s.id}`;
                      const open = openSource === key;
                      return (
                        <div key={s.id}>
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => void openCitation(turn.id, s, open)}
                            className="min-h-[44px] rounded-full border border-ghost px-3 text-small text-ghost focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
                          >
                            § {s.heading || 'Introduction'}
                          </button>
                          {open ? (
                            <div className="mt-2">
                              {sourceNotice ? (
                                <p className="mb-2 text-caption text-muted" role="status">
                                  {sourceNotice}
                                </p>
                              ) : null}
                              <InsetCard>
                                <p className="whitespace-pre-wrap text-small text-fg">{s.text}</p>
                              </InsetCard>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </>
            ) : null}
          </Card>
        </div>
      ))}

      {/* Suggestions: the model's follow-ups after an answer, the starters on an empty thread (design steering 6C). */}
      {!busy && suggestions.length > 0 ? (
        <div className="flex flex-col gap-2">
          {suggestions.map((s) => (
            <Button key={s} variant="quiet" block onClick={() => void ask(s)}>
              {s}
            </Button>
          ))}
        </div>
      ) : null}

      <p className="text-caption text-muted">
        Facts about this agreement come only from its text and are cited. General background is labelled. Informational
        assistance, not legal advice.
      </p>
      <div ref={end} aria-hidden="true" className="flex-1" />

      {/* The composer stays at the bottom of the panel body, just above the nav, while the conversation scrolls. */}
      <form
        className="sticky bottom-0 -mx-4 space-y-2 border-t border-line bg-bg px-4 pb-3 pt-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void ask(draft);
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <div className="flex items-end gap-2 rounded-[12px] border border-line bg-inset p-1 focus-within:border-ghost">
          <textarea
            id={inputId}
            rows={2}
            value={draft}
            placeholder="Ask about this agreement"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter starts a new line.
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            className="max-h-40 min-h-[44px] flex-1 resize-y bg-transparent px-2 py-2 text-body text-fg placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
          />
          <button
            type="submit"
            aria-label="Send question"
            disabled={busy || !draft.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-ghost text-bg disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
          >
            <Icon name="send" />
          </button>
        </div>

        {draft.trim() ? (
          <InsetCard>
            <p className="text-caption text-fg" aria-live="polite">
              {plan.length === 0
                ? `No section of this agreement matches. Sends only your question${historySent > 0 ? ' and the recent conversation' : ''} to ${provider.label}, so the answer can only be general background.`
                : `Sends ${plan.length} ${plan.length === 1 ? 'section' : 'sections'}, about ${planChars.toLocaleString()} characters${historySent > 0 ? `, and the last ${historySent} ${historySent === 1 ? 'turn' : 'turns'} of this conversation` : ''}, to ${provider.label}. Nothing else from the page.`}
            </p>
          </InsetCard>
        ) : null}

        <p className="text-caption text-muted">Enter to send, Shift+Enter for a new line.</p>
      </form>
    </div>
  );
}
