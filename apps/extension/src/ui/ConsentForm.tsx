import { useId, useState, type FormEvent } from 'react';
import type { ConsentChoice, ConsentRecord } from '@specter/core';
import { Button, OptionCard } from '@specter/ui';
import { addConsent } from '../graveyard';

const CHOICES: { value: ConsentChoice; label: Record<ConsentRecord['subject'], string> }[] = [
  { value: 'accepted', label: { agreement: 'I accepted', cookies: 'I accepted all cookies' } },
  { value: 'rejected', label: { agreement: 'I declined', cookies: 'I rejected optional cookies' } },
  { value: 'customized', label: { agreement: 'I accepted with changes', cookies: 'I chose some cookies' } },
  { value: 'unknown', label: { agreement: "I'm not sure", cookies: "I'm not sure" } },
];

/**
 * Record my choice (Spec 8 R2.2). The user states the choice; Specter saves it as `user_confirmed`.
 * Nothing is chosen by default, so a record is never made without an explicit pick.
 */
export function ConsentForm({
  site,
  subject: fixedSubject,
  agreementId,
  versionId,
  onSaved,
  onCancel,
}: {
  site?: string;
  subject?: ConsentRecord['subject'];
  agreementId?: string;
  versionId?: string;
  onSaved: (record: ConsentRecord) => void;
  onCancel?: () => void;
}) {
  const ids = useId();
  const [subject, setSubject] = useState<ConsentRecord['subject']>(fixedSubject ?? 'agreement');
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const [domain, setDomain] = useState(site ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!choice) {
      setError('Choose what you did.');
      return;
    }
    const where = domain.trim();
    if (!where) {
      setError('Enter the site, for example example.com.');
      return;
    }
    const record = await addConsent({
      site: where,
      subject,
      choice,
      provenance: 'user_confirmed',
      note,
      agreementId,
      versionId,
    });
    onSaved(record);
  };

  return (
    <form className="space-y-3" onSubmit={(e) => void submit(e)}>
      {site === undefined ? (
        <div>
          <label htmlFor={`${ids}-site`} className="block text-small font-semibold text-fg">
            Site
          </label>
          <input
            id={`${ids}-site`}
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="example.com"
            autoComplete="off"
            className="mt-1 min-h-[44px] w-full rounded-control border border-line bg-inset px-3 font-mono text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
          />
        </div>
      ) : null}

      {fixedSubject === undefined ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-small font-semibold text-fg">What was it about?</legend>
          <OptionCard name={`${ids}-subject`} value="agreement" checked={subject === 'agreement'} onChange={() => setSubject('agreement')} title="An agreement (terms, privacy, sign-up)" />
          <OptionCard name={`${ids}-subject`} value="cookies" checked={subject === 'cookies'} onChange={() => setSubject('cookies')} title="Cookies" />
        </fieldset>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="mb-1 text-small font-semibold text-fg">What did you choose?</legend>
        {CHOICES.map((c) => (
          <OptionCard
            key={c.value}
            name={`${ids}-choice`}
            value={c.value}
            checked={choice === c.value}
            onChange={() => {
              setChoice(c.value);
              setError(null);
            }}
            title={c.label[subject]}
          />
        ))}
      </fieldset>

      <div>
        <label htmlFor={`${ids}-note`} className="block text-small font-semibold text-fg">
          Note (optional)
        </label>
        <textarea
          id={`${ids}-note`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={2}
          className="mt-1 w-full rounded-control border border-line bg-inset px-3 py-2 text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
        />
      </div>

      {error ? (
        <p role="alert" className="text-caption text-high-text">
          {error}
        </p>
      ) : null}
      <p className="text-caption text-muted">Saved as “User confirmed”. A record is a note, not legal proof.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save record</Button>
        {onCancel ? (
          <Button variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
