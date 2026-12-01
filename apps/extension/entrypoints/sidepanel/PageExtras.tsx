import { useCallback, useEffect, useState } from 'react';
import { addressOf, consentLabel, domainOf, type SavedAgreement, type SavedVersion } from '@specter/core';
import { Button, Card, Chip } from '@specter/ui';
import { addConsent, agreementsForDomain, onGraveyardChanged } from '../../src/graveyard';
import { sendMessage, type PendingConsent, type SpecterMessage } from '../../src/messaging';
import { openChanges, openGraveyard } from '../../src/nav';
import { FAILURE_MESSAGE, KIND_LABEL } from '../../src/labels';
import { Resurrection } from '../../src/ui/Resurrection';
import { recheck, type PreviousVersion } from '../../src/versions';

const SHOWN_SAVED = 2;

function savedOn(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * The Page tab's Graveyard parts (Spec 8): the offer to save a cookie choice Specter just observed, and
 * up to two agreements already saved from this site.
 */
export function PageExtras({ tabId, url }: { tabId: number; url: string }) {
  const domain = domainOf(url);
  const [pending, setPending] = useState<PendingConsent | null>(null);
  const [saved, setSaved] = useState<SavedAgreement[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [recheckNote, setRecheckNote] = useState<string | null>(null);
  const [rechecked, setRechecked] = useState<{ previous: PreviousVersion; after: SavedVersion } | null>(null);

  const loadPending = useCallback(async () => {
    const reply = await sendMessage({ type: 'get-pending-consent', tabId });
    setPending(reply?.type === 'pending-consent' ? reply.pending : null);
  }, [tabId]);

  const loadSaved = useCallback(async () => {
    setSaved(domain ? (await agreementsForDomain(domain)).slice(0, SHOWN_SAVED) : []);
  }, [domain]);

  useEffect(() => {
    setDone(null);
    setRecheckNote(null);
    setRechecked(null);
    void loadPending();
    void loadSaved();
    const listener = (raw: unknown) => {
      const m = raw as SpecterMessage;
      if (m.type === 'pending-consent-changed' && m.tabId === tabId) void loadPending();
      return false;
    };
    chrome.runtime.onMessage.addListener(listener);
    const stop = onGraveyardChanged(() => void loadSaved());
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
      stop();
    };
  }, [tabId, loadPending, loadSaved]);

  const dismiss = async () => {
    await sendMessage({ type: 'clear-pending-consent', tabId });
    setPending(null);
  };

  /** Recheck (Spec 9 R4): manual only. Same text says so; a new text is saved and shown. */
  const runRecheck = async (a: SavedAgreement) => {
    setChecking(a.id);
    setRecheckNote(null);
    setRechecked(null);
    try {
      const result = await recheck(a, tabId, url);
      if (result.status === 'unchanged') setRecheckNote('No changes in the text.');
      else if (result.status === 'changed') {
        setRecheckNote('The text changed. Specter saved it as a new version.');
        setRechecked({ previous: result.previous, after: result.after });
      } else if (result.status === 'other_page') setRecheckNote('Open the saved page to recheck it.');
      else setRecheckNote(FAILURE_MESSAGE[result.reason]);
    } finally {
      setChecking(null);
    }
  };

  const keep = async (p: PendingConsent) => {
    await addConsent({
      site: p.domain,
      subject: 'cookies',
      choice: p.choice,
      provenance: 'observed_click',
      controlLabel: p.controlLabel,
    });
    await dismiss();
    setDone('Saved in Consent history.');
  };

  return (
    <>
      {pending ? (
        <Card>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="text-h4 font-semibold">Save this choice?</h4>
            <Chip variant="ghost">Observed click</Chip>
          </div>
          <p className="text-body text-fg">{consentLabel(pending.choice, 'cookies', pending.domain)}.</p>
          <p className="mt-1 text-caption text-muted">
            Specter saw you press “{pending.controlLabel}”. It saves nothing unless you say so. A record is a note, not
            legal proof.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void keep(pending)}>Save</Button>
            <Button variant="quiet" onClick={() => void dismiss()}>
              Not now
            </Button>
          </div>
        </Card>
      ) : null}
      {done ? (
        <p className="text-caption text-fg" role="status">
          {done}
        </p>
      ) : null}

      {saved.length > 0 ? (
        <Card>
          <h4 className="text-h4 font-semibold">Saved from this site</h4>
          <ul className="mt-2 space-y-2">
            {saved.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-body text-fg">{a.title || KIND_LABEL[a.kind]}</span>
                  <span className="block text-caption text-muted">
                    {KIND_LABEL[a.kind]} · saved {savedOn(a.lastSavedAt)}
                    {a.versionCount > 1 ? ` · ${a.versionCount} versions` : ''}
                  </span>
                </span>
                <span className="flex gap-2">
                  {a.url === addressOf(url) ? (
                    <Button variant="secondary" onClick={() => void runRecheck(a)} disabled={checking !== null}>
                      {checking === a.id ? 'Checking' : 'Recheck'}
                    </Button>
                  ) : null}
                  <Button variant="quiet" onClick={() => void openGraveyard(a.id)}>
                    Open
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          {recheckNote ? (
            <p className="mt-2 text-small text-fg" role="status">
              {recheckNote}
            </p>
          ) : null}
        </Card>
      ) : null}

      {rechecked ? (
        <Resurrection
          previous={rechecked.previous}
          nowLabel="Now · rechecked today"
          onCompare={() =>
            void openChanges(rechecked.previous.agreement.id, rechecked.previous.before.id, rechecked.after.id)
          }
        />
      ) : null}
    </>
  );
}
