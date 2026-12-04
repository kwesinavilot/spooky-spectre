import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  consentLabel,
  formatBytes,
  searchGraveyard,
  type ClauseFinding,
  type ConsentRecord,
  type SavedAgreement,
  type SavedVersion,
  type SearchHit,
} from '@specter/core';
import { AppShell, Button, Card, Chip, Icon, SearchField, SourceQuote } from '@specter/ui';
import {
  consentsForAgreement,
  deleteAgreement,
  deleteConsent,
  latestVersions,
  listAgreements,
  listConsents,
  listVersions,
  onGraveyardChanged,
  storageUsed,
} from '../../src/graveyard';
import { sortFindings } from '../../src/findingsStore';
import { CATEGORY_LABEL, coverageLabel, KIND_LABEL } from '../../src/labels';
import { agreementFromHash, changesFromHash, openTab, remindersFromHash } from '../../src/nav';
import { listReminders } from '../../src/reminders';
import { ChangesView, type ChangesTarget } from '../../src/ui/ChangesView';
import { ConsentForm } from '../../src/ui/ConsentForm';
import { DataSection } from '../../src/ui/DataSection';
import { RemindersView } from '../../src/ui/RemindersView';

type View = 'agreements' | 'consents' | 'changes' | 'reminders' | 'data';

function viewFromHash(hash: string): View {
  if (changesFromHash(hash)) return 'changes';
  if (remindersFromHash(hash)) return 'reminders';
  return 'agreements';
}

const IMPACT: Record<ClauseFinding['concern'], { label: string; chip: 'high' | 'medium' | 'neutral'; card: 'high' | 'medium' | 'default' }> = {
  high: { label: 'High impact', chip: 'high', card: 'high' },
  medium: { label: 'Medium impact', chip: 'medium', card: 'medium' },
  low: { label: 'Low impact', chip: 'neutral', card: 'default' },
};

const NOT_PROOF = 'A record is a note, not legal proof.';

function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function dayTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * The Graveyard (Spec 8, design steering §6E): saved agreements and the consent ledger, kept on this device.
 * It shows only what was saved; it never implies knowledge of choices made elsewhere.
 */
export default function App() {
  const [view, setView] = useState<View>(() => viewFromHash(location.hash));
  const [reminderLink, setReminderLink] = useState<string | null>(() => remindersFromHash(location.hash)?.agreementId ?? null);
  const [upcomingReminders, setUpcomingReminders] = useState(0);
  const [openId, setOpenId] = useState<string | null>(() => agreementFromHash(location.hash));
  const [changes, setChanges] = useState<ChangesTarget | null>(() => changesFromHash(location.hash));
  const [agreements, setAgreements] = useState<SavedAgreement[]>([]);
  const [latest, setLatest] = useState<SavedVersion[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [bytes, setBytes] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const a = await listAgreements();
    const [v, c, used, r] = await Promise.all([latestVersions(a), listConsents(), storageUsed(), listReminders()]);
    setUpcomingReminders(r.filter((x) => x.status === 'scheduled').length);
    setAgreements(a);
    setLatest(v);
    setConsents(c);
    setBytes(used);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
    const stop = onGraveyardChanged(() => void load());
    const onHash = () => {
      const target = changesFromHash(location.hash);
      if (target) {
        setView('changes');
        setChanges(target);
        return;
      }
      const rem = remindersFromHash(location.hash);
      if (rem) {
        setView('reminders');
        setReminderLink(rem.agreementId);
        return;
      }
      const id = agreementFromHash(location.hash);
      if (id) {
        setView('agreements');
        setOpenId(id);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      stop();
      window.removeEventListener('hashchange', onHash);
    };
  }, [load]);

  const hits = useMemo(
    () => (query.trim() ? searchGraveyard(query, { agreements, latest, consents }) : null),
    [query, agreements, latest, consents],
  );

  const open = (id: string | null) => {
    setOpenId(id);
    history.replaceState(null, '', id ? `#agreement=${encodeURIComponent(id)}` : location.pathname);
  };

  const go = (next: View) => {
    setView(next);
    setQuery('');
    setChanges(null);
    setReminderLink(null);
    open(null);
    if (next === 'reminders') history.replaceState(null, '', '#reminders');
  };

  const remindFor = (agreementId: string) => {
    setView('reminders');
    setQuery('');
    setOpenId(null);
    setReminderLink(agreementId);
    history.replaceState(null, '', `#reminders&for=${encodeURIComponent(agreementId)}`);
  };

  const compare = (t: ChangesTarget | null) => {
    setView('changes');
    setQuery('');
    setOpenId(null);
    setChanges(t);
    const hash = t
      ? `#changes=${encodeURIComponent(t.agreementId)}${t.a && t.b ? `&a=${encodeURIComponent(t.a)}&b=${encodeURIComponent(t.b)}` : ''}`
      : '';
    history.replaceState(null, '', hash || location.pathname);
  };

  return (
    <AppShell title="The Graveyard" onHelp={() => openTab('help')} wide>
      <div className="flex flex-col gap-6 md:flex-row">
        <nav aria-label="Graveyard" className="md:w-[232px] md:shrink-0">
          <ul className="space-y-1">
            <NavItem active={view === 'agreements'} onClick={() => go('agreements')} count={agreements.length}>
              Agreements
            </NavItem>
            <NavItem active={view === 'consents'} onClick={() => go('consents')} count={consents.length}>
              Consent history
            </NavItem>
            <NavItem active={view === 'changes'} onClick={() => go('changes')} count={agreements.filter((a) => a.versionCount >= 2).length}>
              Changes
            </NavItem>
            <NavItem active={view === 'reminders'} onClick={() => go('reminders')} count={upcomingReminders}>
              Reminders
            </NavItem>
            <NavItem active={view === 'data'} onClick={() => go('data')}>
              Your data
            </NavItem>
          </ul>
          <p className="mt-4 text-caption text-muted">
            {bytes !== null ? `About ${formatBytes(bytes)} used on this device.` : 'Stored on this device only.'}
          </p>
        </nav>

        <div className="min-w-0 flex-1 space-y-4">
          {view !== 'data' && view !== 'reminders' && !(view === 'changes' && changes) ? (
            <SearchField
              label="Search saved agreements and consent records"
              placeholder="Search saved agreements and consent records"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (e.target.value) open(null);
              }}
            />
          ) : null}

          {!loaded ? (
            <p className="text-muted" aria-live="polite">
              Opening the Graveyard.
            </p>
          ) : hits ? (
            <SearchResults
              hits={hits}
              agreements={agreements}
              consents={consents}
              onOpen={(id) => {
                setQuery('');
                setView('agreements');
                open(id);
              }}
            />
          ) : view === 'agreements' ? (
            openId ? (
              <AgreementDetail
                id={openId}
                agreements={agreements}
                onBack={() => open(null)}
                onCompare={(id) => compare({ agreementId: id, a: null, b: null })}
                onRemind={remindFor}
              />
            ) : (
              <AgreementList agreements={agreements} onOpen={open} onCompare={(id) => compare({ agreementId: id, a: null, b: null })} />
            )
          ) : view === 'changes' ? (
            <ChangesView agreements={agreements} target={changes} onTarget={compare} />
          ) : view === 'reminders' ? (
            <RemindersView agreements={agreements} linkTo={reminderLink} />
          ) : view === 'consents' ? (
            <ConsentHistory consents={consents} agreements={agreements} onOpen={(id) => { setView('agreements'); open(id); }} />
          ) : (
            <Card>
              <h2 className="mb-2 text-h3 font-semibold">Your data</h2>
              <DataSection />
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function NavItem({
  active = false,
  disabled = false,
  onClick,
  count,
  chip,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  count?: number;
  chip?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-current={active ? 'page' : undefined}
        className={
          'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-control px-3 text-left text-body font-semibold ' +
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost ' +
          (active ? 'bg-surface-2 text-ghost' : disabled ? 'cursor-not-allowed text-muted' : 'text-fg hover:bg-surface-2')
        }
      >
        <span>{children}</span>
        {chip ? <Chip>{chip}</Chip> : count !== undefined ? <span className="text-caption text-muted">{count}</span> : null}
      </button>
    </li>
  );
}

/* ---------------------------------------------------------------- agreements */

function AgreementList({
  agreements,
  onOpen,
  onCompare,
}: {
  agreements: SavedAgreement[];
  onOpen: (id: string) => void;
  onCompare: (id: string) => void;
}) {
  if (agreements.length === 0) {
    return (
      <Card>
        <h2 className="text-h3 font-semibold">No saved agreements yet</h2>
        <p className="mt-1 text-muted">
          Analyze an agreement in the side panel and press Save snapshot. Nothing is kept until you do.
        </p>
      </Card>
    );
  }
  return (
    <section aria-labelledby="agreements-title" className="space-y-3">
      <h2 id="agreements-title" className="text-h3 font-semibold">
        Agreements
      </h2>
      <ul className="space-y-3">
        {agreements.map((a) => (
          <li key={a.id}>
            <AgreementRow agreement={a} onOpen={() => onOpen(a.id)} onCompare={() => onCompare(a.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AgreementRow({
  agreement: a,
  onOpen,
  onCompare,
}: {
  agreement: SavedAgreement;
  onOpen: () => void;
  onCompare: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-h4 font-semibold text-fg">{a.title || KIND_LABEL[a.kind]}</p>
          <p className="mt-1 text-small text-muted">
            <span className="font-mono">{a.domain}</span> · {KIND_LABEL[a.kind]} · saved {day(a.lastSavedAt)} ·{' '}
            {a.versionCount} {a.versionCount === 1 ? 'version' : 'versions'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onOpen}>
            <Icon name="open" /> Open
          </Button>
          {a.versionCount >= 2 ? (
            <Button variant="quiet" onClick={onCompare}>
              <Icon name="compare" /> Compare
            </Button>
          ) : null}
          {!confirm ? (
            <Button variant="quiet" onClick={() => setConfirm(true)}>
              <Icon name="trash" /> Delete
            </Button>
          ) : null}
        </div>
      </div>
      {confirm ? (
        <div className="mt-3 rounded-control bg-inset p-3" role="group" aria-label="Confirm delete">
          <p className="text-small text-fg">
            Delete this agreement and its {a.versionCount} {a.versionCount === 1 ? 'version' : 'versions'}? Consent
            records stay in Consent history.
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="quiet" onClick={() => setConfirm(false)} autoFocus>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void deleteAgreement(a.id)}>
              <Icon name="trash" /> Delete
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function AgreementDetail({
  id,
  agreements,
  onBack,
  onCompare,
  onRemind,
}: {
  id: string;
  agreements: SavedAgreement[];
  onBack: () => void;
  onCompare: (id: string) => void;
  onRemind: (id: string) => void;
}) {
  const agreement = agreements.find((a) => a.id === id) ?? null;
  const [versions, setVersions] = useState<SavedVersion[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [linked, setLinked] = useState<ConsentRecord[]>([]);
  const [recording, setRecording] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => {
    const [v, c] = await Promise.all([listVersions(id), consentsForAgreement(id)]);
    setVersions(v);
    setLinked(c);
    setChosen((prev) => (prev && v.some((x) => x.id === prev) ? prev : (v[0]?.id ?? null)));
  }, [id]);

  useEffect(() => {
    void load();
    return onGraveyardChanged(() => void load());
  }, [load]);

  useEffect(() => {
    document.getElementById('agreement-title')?.focus();
  }, [id]);

  if (!agreement) {
    return (
      <Card>
        <p className="text-fg">This agreement is no longer in the Graveyard.</p>
        <Button className="mt-3" variant="secondary" onClick={onBack}>
          <Icon name="back" /> Back to agreements
        </Button>
      </Card>
    );
  }

  const version = versions.find((v) => v.id === chosen) ?? null;
  const coverage = version ? coverageLabel(version.completeness) : null;
  const findings = version ? sortFindings(version.findings) : [];

  return (
    <section aria-labelledby="agreement-title" className="space-y-4">
      <Button variant="quiet" onClick={onBack}>
        <Icon name="back" /> Back to agreements
      </Button>
      <Card>
        <h2 id="agreement-title" tabIndex={-1} className="text-h3 font-semibold">
          {agreement.title || KIND_LABEL[agreement.kind]}
        </h2>
        <p className="mt-1 text-small text-muted">
          <span className="font-mono">{agreement.url}</span>
        </p>
        <p className="mt-1 text-small text-muted">
          {KIND_LABEL[agreement.kind]} · first saved {day(agreement.firstSavedAt)} · last saved {day(agreement.lastSavedAt)}
        </p>
      </Card>

      {versions.length > 1 ? (
        <Card>
          <fieldset>
            <legend className="mb-2 text-h4 font-semibold">Versions</legend>
            <div className="flex flex-wrap gap-2">
              {versions.map((v, i) => (
                <label
                  key={v.id}
                  className={
                    'flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border px-3 text-small ' +
                    (v.id === chosen ? 'border-ghost text-fg ring-1 ring-inset ring-ghost' : 'border-line text-muted')
                  }
                >
                  <input
                    type="radio"
                    name="version"
                    className="h-4 w-4 accent-[#C7A7FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
                    checked={v.id === chosen}
                    onChange={() => setChosen(v.id)}
                  />
                  {i === 0 ? 'Latest · ' : ''}
                  {dayTime(v.savedAt)}
                </label>
              ))}
            </div>
            <Button className="mt-3" variant="secondary" onClick={() => onCompare(agreement.id)}>
              <Icon name="compare" /> Compare versions
            </Button>
          </fieldset>
        </Card>
      ) : null}

      {version ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {coverage ? <Chip variant={coverage.complete ? 'ok' : 'medium'}>{coverage.text}</Chip> : null}
            {version.analysis === 'limited' ? <Chip>Limited · on-device only</Chip> : null}
            <span className="text-caption text-muted">Saved {dayTime(version.savedAt)}</span>
          </div>

          {version.analysis === 'limited' ? (
            <Card>
              <p className="text-fg">This version was saved without AI findings.</p>
              <p className="mt-1 text-small text-muted">Analyze it again with an AI model and save it to add them.</p>
            </Card>
          ) : findings.length === 0 ? (
            <Card>
              <p className="text-fg">No clauses of concern were found in what Specter could read.</p>
            </Card>
          ) : (
            <ul className="space-y-3">
              {findings.map((f) => (
                <li key={f.id}>
                  <SavedFinding finding={f} version={version} />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-h4 font-semibold">Your choices for this agreement</h3>
          {!recording ? (
            <Button variant="secondary" onClick={() => setRecording(true)}>
              <Icon name="record" /> Record my choice
            </Button>
          ) : null}
        </div>
        {recording ? (
          <div className="mt-3">
            <ConsentForm
              site={agreement.domain}
              subject={agreement.kind === 'cookie_banner' ? 'cookies' : 'agreement'}
              agreementId={agreement.id}
              versionId={version?.id}
              onSaved={() => setRecording(false)}
              onCancel={() => setRecording(false)}
            />
          </div>
        ) : null}
        {linked.length === 0 && !recording ? (
          <p className="mt-2 text-small text-muted">No choice recorded for this agreement.</p>
        ) : null}
        {linked.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {linked.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 text-small text-fg">
                <span>{consentLabel(c.choice, c.subject, c.domain)}</span>
                <ProvenanceChip record={c} />
                <span className="text-caption text-muted">{dayTime(c.recordedAt)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-2 text-caption text-muted">{NOT_PROOF} A changed policy is never a new consent.</p>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-h4 font-semibold">Reminders</h3>
          <Button variant="secondary" onClick={() => onRemind(agreement.id)}>
            <Icon name="bell" /> Add a reminder
          </Button>
        </div>
        <p className="mt-2 text-small text-muted">
          For a trial end or a cancellation deadline. You choose the date; Specter does not work it out.
        </p>
      </Card>

      <Card variant="dashed">
        {!confirm ? (
          <Button variant="danger" onClick={() => setConfirm(true)}>
            <Icon name="trash" /> Delete this agreement
          </Button>
        ) : (
          <div role="group" aria-label="Confirm delete">
            <p className="text-small text-fg">
              Delete this agreement and its {agreement.versionCount} {agreement.versionCount === 1 ? 'version' : 'versions'}?
              Consent records stay in Consent history.
            </p>
            <div className="mt-2 flex gap-2">
              <Button variant="quiet" onClick={() => setConfirm(false)} autoFocus>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  void deleteAgreement(agreement.id).then(onBack);
                }}
              >
                <Icon name="trash" /> Delete
              </Button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}

function SavedFinding({ finding, version }: { finding: ClauseFinding; version: SavedVersion }) {
  const impact = IMPACT[finding.concern];
  const section = version.sections.find((s) => s.id === finding.evidence.sectionId);
  const quote = finding.evidence.exactQuote;
  return (
    <Card variant={impact.card}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-caption font-semibold uppercase tracking-wide text-muted">{CATEGORY_LABEL[finding.category]}</span>
        <Chip variant={impact.chip}>{impact.label}</Chip>
      </div>
      <h4 className="mt-2 text-h4 font-semibold text-fg">{finding.summary}</h4>
      <p className="mt-1 text-small text-muted">{finding.implication}</p>
      <div className="mt-3">
        <SourceQuote text={quote} mark={[0, quote.length]} cite={section?.heading} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-caption text-muted">{section ? `§ ${section.heading}` : 'Section not listed'}</span>
        {finding.verified ? <Chip variant="ok">Source verified</Chip> : null}
      </div>
      {finding.notStated.map((item, i) => (
        <p key={i} className="mt-2 text-caption text-muted">
          Not stated: {item}
        </p>
      ))}
    </Card>
  );
}

/* ---------------------------------------------------------------- consent ledger */

function ProvenanceChip({ record }: { record: ConsentRecord }) {
  return record.provenance === 'observed_click' ? <Chip variant="ghost">Observed click</Chip> : <Chip>User confirmed</Chip>;
}

function ConsentHistory({
  consents,
  agreements,
  onOpen,
}: {
  consents: ConsentRecord[];
  agreements: SavedAgreement[];
  onOpen: (agreementId: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <section aria-labelledby="consents-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="consents-title" className="text-h3 font-semibold">
          Consent history
        </h2>
        {!adding ? (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Icon name="plus" /> Add entry
          </Button>
        ) : null}
      </div>
      <p className="text-small text-muted">
        Choices Specter observed and you chose to save, or that you entered yourself. {NOT_PROOF}
      </p>
      {adding ? (
        <Card>
          <ConsentForm onSaved={() => setAdding(false)} onCancel={() => setAdding(false)} />
        </Card>
      ) : null}
      {consents.length === 0 && !adding ? (
        <Card>
          <p className="text-muted">No consent records yet.</p>
        </Card>
      ) : null}
      <ul className="space-y-3">
        {consents.map((c) => (
          <li key={c.id}>
            <ConsentRow record={c} agreement={agreements.find((a) => a.id === c.agreementId) ?? null} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ConsentRow({
  record: c,
  agreement,
  onOpen,
}: {
  record: ConsentRecord;
  agreement: SavedAgreement | null;
  onOpen: (agreementId: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body font-semibold text-fg">{consentLabel(c.choice, c.subject, c.domain)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
            <span>{dayTime(c.recordedAt)}</span>
            <ProvenanceChip record={c} />
            {c.controlLabel ? <span>Pressed “{c.controlLabel}”</span> : null}
          </div>
          {c.note ? <p className="mt-2 whitespace-pre-line text-small text-fg">{c.note}</p> : null}
          {agreement ? (
            <button
              type="button"
              onClick={() => onOpen(agreement.id)}
              className="mt-2 min-h-[44px] text-left text-small text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
            >
              {agreement.title || KIND_LABEL[agreement.kind]}
            </button>
          ) : null}
        </div>
        {!confirm ? (
          <Button variant="quiet" onClick={() => setConfirm(true)}>
            <Icon name="trash" /> Delete
          </Button>
        ) : (
          <div className="flex gap-2" role="group" aria-label="Confirm delete">
            <Button variant="quiet" onClick={() => setConfirm(false)} autoFocus>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void deleteConsent(c.id)}>
              <Icon name="trash" /> Delete record
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- search */

function SearchResults({
  hits,
  agreements,
  consents,
  onOpen,
}: {
  hits: SearchHit[];
  agreements: SavedAgreement[];
  consents: ConsentRecord[];
  onOpen: (agreementId: string) => void;
}) {
  return (
    <section aria-labelledby="results-title" className="space-y-3">
      <h2 id="results-title" className="text-h3 font-semibold" aria-live="polite">
        {hits.length === 0 ? 'Nothing saved matches' : `${hits.length} ${hits.length === 1 ? 'result' : 'results'}`}
      </h2>
      {hits.length === 0 ? (
        <p className="text-small text-muted">Search covers only what you saved here: agreements and consent records.</p>
      ) : null}
      <ul className="space-y-3">
        {hits.map((h) => {
          if (h.type === 'agreement') {
            const a = agreements.find((x) => x.id === h.id);
            if (!a) return null;
            return (
              <li key={`a:${h.id}`}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-h4 font-semibold text-fg">{a.title || KIND_LABEL[a.kind]}</p>
                      <p className="mt-1 text-small text-muted">
                        <span className="font-mono">{a.domain}</span> · {KIND_LABEL[a.kind]}
                      </p>
                      {h.snippet ? <p className="mt-2 font-mono text-small text-fg">{h.snippet}</p> : null}
                    </div>
                    <Button variant="secondary" onClick={() => onOpen(a.id)}>
                      <Icon name="open" /> Open
                    </Button>
                  </div>
                </Card>
              </li>
            );
          }
          const c = consents.find((x) => x.id === h.id);
          if (!c) return null;
          return (
            <li key={`c:${h.id}`}>
              <Card>
                <p className="text-body font-semibold text-fg">{consentLabel(c.choice, c.subject, c.domain)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
                  <span>{dayTime(c.recordedAt)}</span>
                  <ProvenanceChip record={c} />
                </div>
                {c.note ? <p className="mt-2 text-small text-fg">{c.note}</p> : null}
              </Card>
            </li>
          );
        })}
      </ul>
      <p className="text-caption text-muted">{NOT_PROOF}</p>
    </section>
  );
}
