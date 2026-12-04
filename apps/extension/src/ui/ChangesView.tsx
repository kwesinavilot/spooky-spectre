import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { budgetChars, changePassages, explainChanges, ProviderError, type ChangePassage, type ExplainOutcome } from '@specter/ai';
import {
  compareVersions,
  excerptParts,
  sideOf,
  type SavedAgreement,
  type SavedVersion,
  type SectionChange,
} from '@specter/core';
import { Button, Card, Chip, DiffText, Icon, InsetCard } from '@specter/ui';
import { PROVIDERS } from '../aiConnect';
import { connectionFor } from '../analysisRunner';
import { listVersions, onGraveyardChanged } from '../graveyard';
import { ASK_MESSAGE, KIND_LABEL, type AnalysisFailure } from '../labels';
import { getPrefs, TOKEN_BUDGET_DEFAULT } from '../prefs';
import { useSettings } from '../store/settings';
import { useMotionLevel } from './motion';

const RISE_CSS = `
@keyframes sv-res-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes sv-res-fade{from{opacity:0}to{opacity:1}}
.sv-res-immersive{animation:sv-res-rise .5s ease-out 1 both}
.sv-res-subtle{animation:sv-res-fade .15s ease-out 1 both}
`;

const EXPLAIN_FAILURE: Partial<Record<AnalysisFailure, string>> = {
  no_provider: 'Connect an AI model to explain changes.',
  invalid_output: 'The reply could not be read as an explanation.',
  cancelled: 'Cancelled.',
  error: 'Something went wrong while explaining.',
};

function dayTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export interface ChangesTarget {
  agreementId: string;
  a: string | null;
  b: string | null;
}

/**
 * The Graveyard's Changes view (Spec 9 R2, design steering §6E). Without a target it lists agreements that
 * have two versions. With one, it compares version A (older) with B (newer), section by section.
 */
export function ChangesView({
  agreements,
  target,
  onTarget,
}: {
  agreements: SavedAgreement[];
  target: ChangesTarget | null;
  onTarget: (t: ChangesTarget | null) => void;
}) {
  if (!target) {
    const many = agreements.filter((a) => a.versionCount >= 2);
    return (
      <section aria-labelledby="changes-title" className="space-y-3">
        <h2 id="changes-title" className="text-h3 font-semibold">
          Changes
        </h2>
        {many.length === 0 ? (
          <Card>
            <p className="text-fg">No saved agreement has two versions yet.</p>
            <p className="mt-1 text-small text-muted">
              Press Recheck on a saved page in the side panel, or save it again after it changes.
            </p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {many.map((a) => (
              <li key={a.id}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-h4 font-semibold text-fg">{a.title || KIND_LABEL[a.kind]}</p>
                      <p className="mt-1 text-small text-muted">
                        <span className="font-mono">{a.domain}</span> · {a.versionCount} versions · last saved {day(a.lastSavedAt)}
                      </p>
                    </div>
                    <Button variant="secondary" onClick={() => onTarget({ agreementId: a.id, a: null, b: null })}>
                      Compare
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  const agreement = agreements.find((a) => a.id === target.agreementId) ?? null;
  return <Comparison agreement={agreement} target={target} onTarget={onTarget} />;
}

function Comparison({
  agreement,
  target,
  onTarget,
}: {
  agreement: SavedAgreement | null;
  target: ChangesTarget;
  onTarget: (t: ChangesTarget | null) => void;
}) {
  const ids = useId();
  const [versions, setVersions] = useState<SavedVersion[] | null>(null);
  const level = useMotionLevel();

  const load = useCallback(async () => setVersions(await listVersions(target.agreementId)), [target.agreementId]);
  useEffect(() => {
    void load();
    return onGraveyardChanged(() => void load());
  }, [load]);
  useEffect(() => {
    document.getElementById('comparison-title')?.focus();
  }, [target.agreementId]);

  // B is the newer of the two, A the older; defaults are the latest version and the one before it.
  const pair = useMemo(() => {
    if (!versions || versions.length < 2) return null;
    const pick = (id: string | null, fallback: SavedVersion) => versions.find((v) => v.id === id) ?? fallback;
    let a = pick(target.a, versions[1]!);
    let b = pick(target.b, versions[0]!);
    if (a.savedAt > b.savedAt) [a, b] = [b, a];
    return { a, b };
  }, [versions, target.a, target.b]);

  const comparison = useMemo(() => (pair ? compareVersions(pair.a, pair.b) : null), [pair]);

  if (!agreement) {
    return (
      <Card>
        <p className="text-fg">This agreement is no longer in the Graveyard.</p>
        <Button className="mt-3" variant="secondary" onClick={() => onTarget(null)}>
          Back to Changes
        </Button>
      </Card>
    );
  }
  if (versions === null) return <p className="text-muted">Opening the versions.</p>;
  if (!pair || !comparison) {
    return (
      <Card>
        <p className="text-fg">This agreement has only one saved version.</p>
        <Button className="mt-3" variant="secondary" onClick={() => onTarget(null)}>
          Back to Changes
        </Button>
      </Card>
    );
  }

  const changes = comparison.sections;
  const rise = level === 'immersive' || level === 'possessed' ? 'sv-res-immersive' : level === 'subtle' ? 'sv-res-subtle' : '';
  const select = (side: 'a' | 'b', id: string) =>
    onTarget({ agreementId: agreement.id, a: side === 'a' ? id : pair.a.id, b: side === 'b' ? id : pair.b.id });

  return (
    <section aria-labelledby="comparison-title" className="space-y-4">
      <style>{RISE_CSS}</style>
      <Button variant="quiet" onClick={() => onTarget(null)}>
        Back to Changes
      </Button>
      <Card>
        <h2 id="comparison-title" tabIndex={-1} className="text-h3 font-semibold">
          {agreement.title || KIND_LABEL[agreement.kind]}
        </h2>
        <p className="mt-1 font-mono text-small text-muted">{agreement.url}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip>A · {day(pair.a.savedAt)}</Chip>
          <span className="sr-only">compared with</span>
          <span className="text-muted">
            <Icon name="arrow" />
          </span>
          <Chip variant="ghost">B · {day(pair.b.savedAt)}</Chip>
          <Chip variant={comparison.counts.changed ? 'medium' : 'neutral'}>{comparison.counts.changed} changed</Chip>
          <Chip variant={comparison.counts.added ? 'ok' : 'neutral'}>{comparison.counts.added} added</Chip>
          <Chip variant={comparison.counts.removed ? 'high' : 'neutral'}>{comparison.counts.removed} removed</Chip>
        </div>
        {versions.length > 2 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(['a', 'b'] as const).map((side) => (
              <div key={side}>
                <label htmlFor={`${ids}-${side}`} className="block text-small font-semibold text-fg">
                  Version {side.toUpperCase()}
                </label>
                <select
                  id={`${ids}-${side}`}
                  value={side === 'a' ? pair.a.id : pair.b.id}
                  onChange={(e) => select(side, e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-control border border-line bg-inset px-3 text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {dayTime(v.savedAt)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        ) : null}
      </Card>

      <InsetCard>
        <p className="text-small text-fg">A changed policy is not a new consent. Specter compares the saved text only.</p>
      </InsetCard>

      {changes.length === 0 ? (
        <Card>
          <p className="text-fg">No changes in the text.</p>
        </Card>
      ) : (
        <ul className="space-y-4">
          {changes.map((c, i) => (
            <li key={`${c.before?.id ?? ''}:${c.after?.id ?? ''}:${i}`}>
              <ChangeCard change={c} a={pair.a} b={pair.b} rise={rise} />
            </li>
          ))}
        </ul>
      )}

      {changes.length > 0 ? <ExplainChanges changes={changes} a={pair.a} b={pair.b} /> : null}
    </section>
  );
}

function ChangeCard({ change, a, b, rise }: { change: SectionChange; a: SavedVersion; b: SavedVersion; rise: string }) {
  const parts = excerptParts(change.parts);
  const heading = change.after?.heading || change.before?.heading || 'Introduction';
  const status = change.status === 'changed' ? 'Changed' : change.status === 'added' ? 'Added' : 'Removed';
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-h4 font-semibold">§ {heading}</h3>
        <Chip variant={change.status === 'changed' ? 'medium' : change.status === 'added' ? 'ok' : 'high'}>{status}</Chip>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <section aria-label={`Version A, saved ${day(a.savedAt)}`} className={`rounded-quote border border-line bg-inset p-3 ${rise}`}>
          <p className="mb-1 text-caption font-semibold text-muted">Version A · {day(a.savedAt)}</p>
          {change.before ? <DiffText segments={sideOf(parts, 'before')} /> : <p className="text-small text-muted">Not in this version.</p>}
        </section>
        <section aria-label={`Version B, saved ${day(b.savedAt)}`} className="rounded-quote border border-line bg-inset p-3">
          <p className="mb-1 text-caption font-semibold text-muted">Version B · {day(b.savedAt)}</p>
          {change.after ? <DiffText segments={sideOf(parts, 'after')} /> : <p className="text-small text-muted">Removed in this version.</p>}
        </section>
      </div>
    </Card>
  );
}

/** Explain changes (Spec 9 R3): shows what will be sent, sends only on the user's press, cites both sides. */
function ExplainChanges({ changes, a, b }: { changes: SectionChange[]; a: SavedVersion; b: SavedVersion }) {
  const storedProvider = useSettings((s) => s.providerId);
  const provider = PROVIDERS.find((p) => p.id === storedProvider) ?? null;
  const [maxChars, setMaxChars] = useState(budgetChars(TOKEN_BUDGET_DEFAULT));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExplainOutcome | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    void getPrefs().then((p) => setMaxChars(budgetChars(p.tokenBudget)));
  }, []);
  useEffect(() => {
    setResult(null);
    setFailure(null);
  }, [a.id, b.id]);

  const passages = useMemo(() => changePassages(changes, maxChars), [changes, maxChars]);
  const chars = passages.reduce((n, p) => n + p.text.length, 0);
  const byId = new Map(passages.map((p) => [p.id, p]));
  const labels = { before: `saved ${day(a.savedAt)}`, after: `saved ${day(b.savedAt)}` };

  const run = async () => {
    setBusy(true);
    setFailure(null);
    setResult(null);
    try {
      const conn = await connectionFor(provider?.id ?? null);
      if (!conn.ok) {
        setFailure(EXPLAIN_FAILURE[conn.failure] ?? 'Connect an AI model to explain changes.');
        return;
      }
      setResult(await explainChanges({ provider: conn.provider, model: conn.model, apiKey: conn.apiKey, passages, labels }));
    } catch (err) {
      setFailure(err instanceof ProviderError ? ASK_MESSAGE[err.code] : EXPLAIN_FAILURE.error!);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card variant="dashed">
      <h3 className="text-h4 font-semibold">Explain changes</h3>
      {!provider ? (
        <p className="mt-1 text-small text-muted">
          Connect an AI model in the side panel (key icon, AI connectivity) to have the changes explained. The
          comparison above works without it.
        </p>
      ) : (
        <>
          <InsetCard className="mt-2">
            <p className="text-caption text-fg">
              Sends {passages.length} {passages.length === 1 ? 'passage' : 'passages'} (old and new), about {chars.toLocaleString()}{' '}
              characters, to {provider.label}. Nothing else is sent.
            </p>
            <details className="mt-2">
              <summary className="min-h-[44px] cursor-pointer text-caption text-ghost focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost">
                See what will be sent
              </summary>
              <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                {passages.map((p) => (
                  <li key={p.id}>
                    <p className="text-caption font-semibold text-fg">
                      {p.id.startsWith('old:') ? 'Version A' : 'Version B'} · {p.heading}
                    </p>
                    <p className="whitespace-pre-wrap font-mono text-caption text-muted">{p.text}</p>
                  </li>
                ))}
              </ul>
            </details>
          </InsetCard>
          <Button className="mt-3" variant="secondary" onClick={() => void run()} disabled={busy || passages.length === 0}>
            {busy ? 'Explaining' : 'Explain changes'}
          </Button>
        </>
      )}

      {failure ? (
        <p className="mt-2 text-small text-fg" role="alert">
          {failure}
        </p>
      ) : null}
      {result?.status === 'invalid_output' ? (
        <p className="mt-2 text-small text-fg" role="alert">
          {EXPLAIN_FAILURE.invalid_output}
        </p>
      ) : null}
      {result?.status === 'no_support' ? (
        <p className="mt-2 text-small text-fg" role="status">
          The explanation did not point to the changed passages, so it is not shown.
        </p>
      ) : null}
      {result?.status === 'explained' ? (
        <div className="mt-3 space-y-3" aria-live="polite">
          <p className="text-body text-fg">{result.summary}</p>
          <ul className="space-y-2">
            {result.points.map((p, i) => (
              <li key={i} className="rounded-control border border-line p-3">
                <p className="text-small text-fg">{p.text}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.citations.map((id) => (
                    <CitationChip key={id} passage={byId.get(id)} id={id} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {result.notStated.map((n, i) => (
            <p key={i} className="text-caption text-muted">
              <Chip variant="medium">Not stated</Chip> {n}
            </p>
          ))}
          <p className="text-caption text-muted">Informational assistance, not legal advice.</p>
        </div>
      ) : null}
    </Card>
  );
}

function CitationChip({ passage, id }: { passage: ChangePassage | undefined; id: string }) {
  const side = id.startsWith('old:') ? 'A' : 'B';
  return <Chip variant="ghost">{`Version ${side} · § ${passage?.heading ?? id}`}</Chip>;
}
