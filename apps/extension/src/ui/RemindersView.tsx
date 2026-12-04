import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  leadLabel,
  parseLocalDate,
  REMINDER_LEADS,
  sortReminders,
  type Reminder,
  type ReminderLead,
  type SavedAgreement,
} from '@specter/core';
import { Button, Card, Chip, Icon } from '@specter/ui';
import { onGraveyardChanged } from '../graveyard';
import { KIND_LABEL } from '../labels';
import { addReminder, completeReminder, deleteReminder, listReminders } from '../reminders';

/**
 * The Graveyard's Reminders view (Spec 11). The user types a name and picks the date. Specter never works
 * out a date from an agreement. One notification fires at 9:00 on the day chosen.
 */

const fieldClass =
  'mt-1 min-h-[44px] w-full rounded-control border border-line bg-inset px-3 text-small text-fg [color-scheme:dark] ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost';

function longDate(date: string): string {
  const d = parseLocalDate(date);
  return d ? d.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : date;
}

function remindTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function RemindersView({ agreements, linkTo }: { agreements: SavedAgreement[]; linkTo: string | null }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [adding, setAdding] = useState(linkTo !== null);
  const [status, setStatus] = useState<string | null>(null);

  const load = useCallback(async () => setReminders(await listReminders()), []);

  useEffect(() => {
    void load();
    return onGraveyardChanged(() => void load());
  }, [load]);

  useEffect(() => {
    if (linkTo !== null) setAdding(true);
  }, [linkTo]);

  const { upcoming, past } = useMemo(() => sortReminders(reminders, new Date()), [reminders]);
  const agreementOf = (id?: string) => (id ? (agreements.find((a) => a.id === id) ?? null) : null);

  return (
    <section aria-labelledby="reminders-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reminders-title" className="text-h3 font-semibold">
          Reminders
        </h2>
        {!adding ? (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Icon name="plus" /> Add reminder
          </Button>
        ) : null}
      </div>
      <p className="text-small text-muted">
        Specter reminds you on a date you choose. It never works out a date from an agreement. Notifications show
        only what you type here.
      </p>

      {adding ? (
        <Card>
          <ReminderForm
            agreements={agreements}
            defaultAgreement={linkTo}
            onSaved={(r) => {
              setAdding(false);
              setStatus(`Reminder set for ${remindTime(r.remindAt)}.`);
              void load();
            }}
            onCancel={() => setAdding(false)}
          />
        </Card>
      ) : null}

      {status ? (
        <p className="text-caption text-fg" role="status">
          {status}
        </p>
      ) : null}

      {reminders.length === 0 && !adding ? (
        <Card>
          <p className="text-muted">No reminders yet. Add one for a trial end or a cancellation deadline you want to keep.</p>
        </Card>
      ) : null}

      {upcoming.length > 0 ? (
        <>
          <h3 className="text-h4 font-semibold">Upcoming</h3>
          <ul className="space-y-3">
            {upcoming.map((r) => (
              <li key={r.id}>
                <ReminderRow reminder={r} agreement={agreementOf(r.agreementId)} />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {past.length > 0 ? (
        <>
          <h3 className="text-h4 font-semibold">Past and done</h3>
          <ul className="space-y-3">
            {past.map((r) => (
              <li key={r.id}>
                <ReminderRow reminder={r} agreement={agreementOf(r.agreementId)} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function ReminderRow({ reminder: r, agreement }: { reminder: Reminder; agreement: SavedAgreement | null }) {
  const [confirm, setConfirm] = useState(false);
  const chip =
    r.status === 'done' ? <Chip variant="ok">Done</Chip> : r.status === 'notified' ? <Chip variant="medium">Reminded</Chip> : <Chip variant="ghost">Scheduled</Chip>;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body font-semibold text-fg">{r.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
            <span>Date: {longDate(r.dueDate)}</span>
            <span>· {leadLabel(r.leadDays)}</span>
            {chip}
          </div>
          {r.status === 'scheduled' ? (
            <p className="mt-1 text-caption text-muted">Notification at {remindTime(r.remindAt)}.</p>
          ) : null}
          {agreement ? (
            <p className="mt-1 text-caption text-muted">
              For {agreement.title || KIND_LABEL[agreement.kind]} · <span className="font-mono">{agreement.domain}</span>
            </p>
          ) : null}
          {r.note ? <p className="mt-2 whitespace-pre-line text-small text-fg">{r.note}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {r.status !== 'done' && !confirm ? (
            <Button variant="secondary" onClick={() => void completeReminder(r.id)}>
              <Icon name="check" /> Mark done
            </Button>
          ) : null}
          {!confirm ? (
            <Button variant="quiet" onClick={() => setConfirm(true)}>
              <Icon name="trash" /> Delete
            </Button>
          ) : (
            <div className="flex gap-2" role="group" aria-label="Confirm delete">
              <Button variant="quiet" onClick={() => setConfirm(false)} autoFocus>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void deleteReminder(r.id)}>
                <Icon name="trash" /> Delete reminder
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function ReminderForm({
  agreements,
  defaultAgreement,
  onSaved,
  onCancel,
}: {
  agreements: SavedAgreement[];
  defaultAgreement: string | null;
  onSaved: (r: Reminder) => void;
  onCancel: () => void;
}) {
  const ids = useId();
  const linked = defaultAgreement ? (agreements.find((a) => a.id === defaultAgreement) ?? null) : null;
  const [title, setTitle] = useState(linked ? `${linked.title || KIND_LABEL[linked.kind]}` : '');
  const [dueDate, setDueDate] = useState('');
  const [lead, setLead] = useState<ReminderLead>(1);
  const [agreementId, setAgreementId] = useState(linked?.id ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const result = await addReminder({
      title,
      dueDate,
      leadDays: lead,
      ...(agreementId ? { agreementId } : {}),
      note,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved(result.reminder);
  };

  return (
    <form className="space-y-3" onSubmit={(e) => void submit(e)} noValidate>
      <div>
        <label htmlFor={`${ids}-title`} className="block text-small font-semibold text-fg">
          Name
        </label>
        <input
          id={`${ids}-title`}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
          maxLength={120}
          placeholder="Streamly trial ends"
          autoComplete="off"
          className={fieldClass}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-date`} className="block text-small font-semibold text-fg">
            Date
          </label>
          <input
            id={`${ids}-date`}
            type="date"
            value={dueDate}
            min={localToday()}
            onChange={(e) => {
              setDueDate(e.target.value);
              setError(null);
            }}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor={`${ids}-lead`} className="block text-small font-semibold text-fg">
            Remind me
          </label>
          <select
            id={`${ids}-lead`}
            value={lead}
            onChange={(e) => {
              setLead(Number(e.target.value) as ReminderLead);
              setError(null);
            }}
            className={fieldClass}
          >
            {REMINDER_LEADS.map((l) => (
              <option key={l} value={l}>
                {leadLabel(l)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {agreements.length > 0 ? (
        <div>
          <label htmlFor={`${ids}-agreement`} className="block text-small font-semibold text-fg">
            Saved agreement (optional)
          </label>
          <select id={`${ids}-agreement`} value={agreementId} onChange={(e) => setAgreementId(e.target.value)} className={fieldClass}>
            <option value="">None</option>
            {agreements.map((a) => (
              <option key={a.id} value={a.id}>
                {(a.title || KIND_LABEL[a.kind]) + ' · ' + a.domain}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div>
        <label htmlFor={`${ids}-note`} className="block text-small font-semibold text-fg">
          Note (optional)
        </label>
        <textarea
          id={`${ids}-note`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder="Cancel in Account settings before this date."
          className="mt-1 w-full rounded-control border border-line bg-inset px-3 py-2 text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
        />
      </div>
      {error ? (
        <p role="alert" className="text-caption text-high-text">
          {error}
        </p>
      ) : null}
      <p className="text-caption text-muted">
        The notification arrives at 9:00 on this device. If the browser is closed then, it appears the next time it starts.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          Save reminder
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
