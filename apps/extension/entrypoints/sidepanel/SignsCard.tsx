import { useEffect, useMemo, useState } from 'react';
import {
  investigatePage,
  investigatePassages,
  ProviderError,
  type InvestigateOutcome,
  type InvestigatePassage,
} from '@specter/ai';
import { signCopy, SIGNS_CAPTION, type ExtractedDocument, type PageSign } from '@specter/core';
import { Button, Card, Chip, InsetCard } from '@specter/ui';
import { PROVIDERS } from '../../src/aiConnect';
import { extractFromTab } from '../../src/analyze';
import { connectionFor } from '../../src/analysisRunner';
import { ASK_MESSAGE } from '../../src/labels';
import { openHelp } from '../../src/nav';
import { useSettings } from '../../src/store/settings';

/**
 * Signs worth checking (Spec 14). The rules ran on the device with detection. "Look closer with AI" reads
 * the page on the device, shows what would be sent, and sends only on Send. Specter never says what a site
 * is; it says what it saw.
 */

type Step =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'preview'; passages: InvestigatePassage[]; providerLabel: string }
  | { kind: 'sending'; passages: InvestigatePassage[] }
  | { kind: 'done'; passages: InvestigatePassage[]; outcome: InvestigateOutcome }
  | { kind: 'failed'; message: string };

const STRENGTH = {
  strong: { chip: 'medium' as const, label: 'Check this' },
  moderate: { chip: 'neutral' as const, label: 'Worth a look' },
};

export function SignsCard({ signs, tabId, host }: { signs: PageSign[]; tabId: number; host: string }) {
  const storedProvider = useSettings((s) => s.providerId);
  const provider = PROVIDERS.find((p) => p.id === storedProvider) ?? null;
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const strong = signs.some((s) => s.strength === 'strong');
  const key = useMemo(() => signs.map((s) => `${s.kind}:${s.target ?? ''}:${s.brand ?? ''}`).join('|'), [signs]);

  // A different page (or a different set of signs) starts over.
  useEffect(() => setStep({ kind: 'idle' }), [key, tabId]);

  const look = async () => {
    if (!provider) return;
    setStep({ kind: 'reading' });
    const requestId = `inv-${Date.now()}`;
    const r = await extractFromTab(tabId, 'page', requestId);
    const doc: ExtractedDocument | null = r.status === 'ok' ? r.doc : null;
    setStep({ kind: 'preview', passages: investigatePassages(signs, doc), providerLabel: provider.label });
  };

  const send = async (passages: InvestigatePassage[]) => {
    setStep({ kind: 'sending', passages });
    try {
      const conn = await connectionFor(provider?.id ?? null);
      if (!conn.ok) {
        setStep({ kind: 'failed', message: 'Connect an AI model to look closer. The signs above are on-device.' });
        return;
      }
      const outcome = await investigatePage({ provider: conn.provider, model: conn.model, apiKey: conn.apiKey, host, passages });
      setStep({ kind: 'done', passages, outcome });
    } catch (err) {
      setStep({ kind: 'failed', message: err instanceof ProviderError ? ASK_MESSAGE[err.code] : 'The request did not complete. Try again.' });
    }
  };

  return (
    <Card variant={strong ? 'medium' : 'default'}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-h4 font-semibold">Signs worth checking</h4>
        <Chip>Limited · on-device only</Chip>
      </div>
      <ul className="mt-3 space-y-3">
        {signs.map((s, i) => {
          const copy = signCopy(s);
          const strength = STRENGTH[s.strength];
          return (
            <li key={i} className="rounded-control border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-small font-semibold text-fg">{copy.title}</p>
                <Chip variant={strength.chip}>{strength.label}</Chip>
              </div>
              <p className="mt-1 text-small text-muted">{copy.detail}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-caption text-muted">{SIGNS_CAPTION}</p>

      {!provider ? (
        <p className="mt-2 text-caption text-muted">Connect an AI model (key icon) to have these signs explained with the page.</p>
      ) : step.kind === 'idle' ? (
        <Button className="mt-3" variant="secondary" onClick={() => void look()}>
          Look closer with AI
        </Button>
      ) : step.kind === 'reading' ? (
        <p className="mt-3 text-small text-muted" aria-live="polite">
          Reading the page on your device.
        </p>
      ) : null}

      {step.kind === 'preview' ? (
        <div className="mt-3 space-y-2">
          <InsetCard>
            <p className="text-caption text-fg">
              Sends the {signs.length} {signs.length === 1 ? 'sign' : 'signs'} and{' '}
              {step.passages.filter((p) => p.id.startsWith('page:')).length} short passages of this page to{' '}
              {step.providerLabel}. No form values are read or sent.
            </p>
            <details className="mt-2">
              <summary className="min-h-[44px] cursor-pointer text-caption text-ghost focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost">
                See what will be sent
              </summary>
              <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                {step.passages.map((p) => (
                  <li key={p.id}>
                    <p className="text-caption font-semibold text-fg">{p.heading}</p>
                    <p className="whitespace-pre-wrap font-mono text-caption text-muted">{p.text}</p>
                  </li>
                ))}
              </ul>
            </details>
          </InsetCard>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void send(step.passages)}>
              Send to {step.providerLabel}
            </Button>
            <Button variant="quiet" onClick={() => setStep({ kind: 'idle' })}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {step.kind === 'sending' ? (
        <p className="mt-3 text-small text-muted" aria-live="polite">
          Waiting for the reply.
        </p>
      ) : null}

      {step.kind === 'failed' ? (
        <div className="mt-3">
          <p className="text-small text-fg" role="alert">
            {step.message}
          </p>
          <Button className="mt-2" variant="quiet" onClick={() => setStep({ kind: 'idle' })}>
            Retry
          </Button>
        </div>
      ) : null}

      {step.kind === 'done' ? <Reading outcome={step.outcome} passages={step.passages} /> : null}

      <button
        type="button"
        onClick={() => void openHelp('article/signs-worth-checking')}
        className="mt-2 min-h-[44px] text-left text-caption text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
      >
        What these signs mean
      </button>
    </Card>
  );
}

function Reading({ outcome, passages }: { outcome: InvestigateOutcome; passages: InvestigatePassage[] }) {
  if (outcome.status === 'invalid_output') {
    return (
      <p className="mt-3 text-small text-fg" role="alert">
        The reply could not be read. The signs above still stand on their own.
      </p>
    );
  }
  if (outcome.status === 'no_support') {
    return (
      <p className="mt-3 text-small text-fg" role="status">
        The reply did not point to the signs or the page, so it is not shown.
      </p>
    );
  }
  const byId = new Map(passages.map((p) => [p.id, p]));
  return (
    <div className="mt-3 space-y-3" aria-live="polite">
      {outcome.summary ? <p className="text-body text-fg">{outcome.summary}</p> : null}
      <ul className="space-y-2">
        {outcome.points.map((p, i) => (
          <li key={i} className="rounded-control border border-line p-3">
            <p className="text-small text-fg">{p.text}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {p.citations.map((id) => (
                <Chip key={id} variant="ghost">
                  {id.startsWith('sign:') ? `Sign ${id.slice(5)}` : `§ ${byId.get(id)?.heading ?? 'Page'}`}
                </Chip>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {outcome.checks.length > 0 ? (
        <div>
          <p className="text-small font-semibold text-fg">You can check</p>
          <ul className="mt-1 list-inside list-disc text-small text-muted">
            {outcome.checks.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {outcome.notStated.map((n, i) => (
        <p key={i} className="text-caption text-muted">
          <Chip variant="medium">Not stated</Chip> {n}
        </p>
      ))}
      <p className="text-caption text-muted">Signs, not a verdict. Informational assistance, not legal advice.</p>
    </div>
  );
}
