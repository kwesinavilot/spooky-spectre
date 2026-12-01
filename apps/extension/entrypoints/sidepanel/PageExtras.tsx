import { useCallback, useEffect, useState } from 'react';
import { consentLabel, domainOf, type SavedAgreement } from '@specter/core';
import { Button, Card, Chip } from '@specter/ui';
import { addConsent, agreementsForDomain, onGraveyardChanged } from '../../src/graveyard';
import { sendMessage, type PendingConsent, type SpecterMessage } from '../../src/messaging';
import { openGraveyard } from '../../src/nav';
import { KIND_LABEL } from '../../src/labels';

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

  const loadPending = useCallback(async () => {
    const reply = await sendMessage({ type: 'get-pending-consent', tabId });
    setPending(reply?.type === 'pending-consent' ? reply.pending : null);
  }, [tabId]);

  const loadSaved = useCallback(async () => {
    setSaved(domain ? (await agreementsForDomain(domain)).slice(0, SHOWN_SAVED) : []);
  }, [domain]);

  useEffect(() => {
    setDone(null);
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
              <li key={a.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-body text-fg">{a.title || KIND_LABEL[a.kind]}</span>
                  <span className="block text-caption text-muted">
                    {KIND_LABEL[a.kind]} · saved {savedOn(a.lastSavedAt)}
                    {a.versionCount > 1 ? ` · ${a.versionCount} versions` : ''}
                  </span>
                </span>
                <Button variant="quiet" onClick={() => void openGraveyard(a.id)}>
                  Open
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
