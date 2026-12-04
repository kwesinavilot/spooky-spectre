import { useCallback, useEffect, useState } from 'react';
import { deleteAllSummary, formatBytes } from '@specter/core';
import { Button, Icon } from '@specter/ui';
import {
  counts as readCounts,
  deleteAll,
  downloadExport,
  onGraveyardChanged,
  storageUsed,
  type GraveyardCounts,
} from '../graveyard';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * "Your data" (Spec 8 R4, Spec 6 task 17): size used, Export JSON, Delete all with a confirm that names the
 * amounts. Shared by the side panel Settings, the Graveyard and Options. Settings and keys are never deleted
 * or exported here.
 */
export function DataSection({ compact = false }: { compact?: boolean }) {
  const [c, setC] = useState<GraveyardCounts | null>(null);
  const [bytes, setBytes] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [next, used] = await Promise.all([readCounts(), storageUsed()]);
    setC(next);
    setBytes(used);
  }, []);

  useEffect(() => {
    void refresh();
    return onGraveyardChanged(() => void refresh());
  }, [refresh]);

  const empty = !c || (c.agreements === 0 && c.consents === 0 && c.reminders === 0);

  const exportNow = async () => {
    await downloadExport();
    setStatus('Export downloaded.');
  };

  const removeAll = async () => {
    const before = c;
    setConfirming(false);
    await deleteAll();
    await refresh();
    setStatus(
      before
        ? `Deleted ${before.agreements} saved ${before.agreements === 1 ? 'agreement' : 'agreements'}, ${before.consents} consent ${before.consents === 1 ? 'record' : 'records'} and ${before.reminders} ${before.reminders === 1 ? 'reminder' : 'reminders'}.`
        : 'Deleted.',
    );
  };

  return (
    <div>
      <p className="text-small text-muted">
        {c
          ? `${c.agreements} saved ${c.agreements === 1 ? 'agreement' : 'agreements'}, ${c.versions} ${c.versions === 1 ? 'version' : 'versions'}, ${c.consents} consent ${c.consents === 1 ? 'record' : 'records'}, ${c.reminders} ${c.reminders === 1 ? 'reminder' : 'reminders'}.`
          : 'Counting saved data.'}
        {bytes !== null ? ` About ${formatBytes(bytes)} used on this device.` : ''}
      </p>
      <div className={compact ? 'mt-3 flex flex-col gap-2' : 'mt-3 flex flex-wrap gap-2'}>
        <Button variant="secondary" block={compact} onClick={() => void exportNow()} disabled={empty}>
          <Icon name="download" /> Export JSON
        </Button>
        <Button variant="danger" block={compact} onClick={() => setConfirming(true)} disabled={empty}>
          <Icon name="trash" /> Delete all
        </Button>
      </div>
      {status ? (
        <p className="mt-2 text-caption text-fg" role="status">
          {status}
        </p>
      ) : null}
      <p className="mt-2 text-caption text-muted">Export holds saved agreements, consent records and reminders only. No keys or settings.</p>
      <ConfirmDialog
        open={confirming}
        title={c ? deleteAllSummary(c) : 'Delete all?'}
        body="This removes them from this device. It cannot be undone. Your settings and AI key stay."
        confirmLabel="Delete all"
        onConfirm={() => void removeAll()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
