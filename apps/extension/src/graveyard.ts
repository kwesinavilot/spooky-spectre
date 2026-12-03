import {
  agreementIdFor,
  ConsentRecord,
  domainOf,
  GraveyardExport,
  planSave,
  SavedAgreement,
  SavedVersion,
  type ClauseFinding,
  type ConsentChoice,
  type ExtractedDocument,
  type SavePlan,
} from '@specter/core';
import { db } from './db/database';
import { clearReminderAlarms } from './reminders';

/**
 * The Graveyard's storage (Spec 8). Everything here runs only after a user action: Save snapshot, Record
 * my choice, Save on an observed click, Delete, Export. Rows are checked with the core schemas before they
 * are written. Nothing is logged.
 */

const CHANGED = 'graveyard-changed';

function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`;
}

/** Tells open Graveyard pages and the side panel to reload. */
function announce(): void {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return;
  try {
    // Rejects when no other extension page is open; that is fine.
    Promise.resolve(chrome.runtime.sendMessage({ type: CHANGED })).catch(() => {});
  } catch {
    // Same: no receiver.
  }
}

/** Calls `cb` when saved data changes in any extension page. Returns the unsubscribe function. */
export function onGraveyardChanged(cb: () => void): () => void {
  const listener = (raw: unknown) => {
    if ((raw as { type?: string })?.type === CHANGED) cb();
    return false;
  };
  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}

/* ---------------------------------------------------------------- agreements */

export interface SnapshotInput {
  doc: ExtractedDocument;
  findings: ClauseFinding[];
  analysis: 'ai' | 'limited';
}

/** Save snapshot (Spec 8 R1). One transaction: the agreement row and its version are written together. */
export async function saveSnapshot(input: SnapshotInput, now = new Date()): Promise<SavePlan> {
  const plan = await db.transaction('rw', db.saved, db.savedVersions, async () => {
    const id = agreementIdFor(input.doc.url, input.doc.kind);
    const existing = (await db.saved.get(id)) ?? null;
    const latest = existing ? ((await db.savedVersions.get(existing.latestVersionId)) ?? null) : null;
    const result = planSave({
      ...input,
      existing,
      latest,
      now: now.toISOString(),
      newVersionId: newId('ver'),
    });
    if (result.status === 'unchanged') return result;
    const agreement = SavedAgreement.parse(result.agreement);
    const version = SavedVersion.parse(result.version);
    await db.savedVersions.put(version);
    await db.saved.put(agreement);
    return result;
  });
  if (plan.status !== 'unchanged') announce();
  return plan;
}

/** Saved agreements, most recently saved first. */
export async function listAgreements(): Promise<SavedAgreement[]> {
  return (await db.saved.orderBy('lastSavedAt').reverse().toArray()) as SavedAgreement[];
}

export async function getAgreement(id: string): Promise<SavedAgreement | null> {
  return (await db.saved.get(id)) ?? null;
}

/** Agreements saved from one site, most recent first. */
export async function agreementsForDomain(domain: string): Promise<SavedAgreement[]> {
  const rows = await db.saved.where('domain').equals(domain).toArray();
  return rows.sort((a, b) => b.lastSavedAt.localeCompare(a.lastSavedAt));
}

/** The versions of one agreement, newest first. */
export async function listVersions(agreementId: string): Promise<SavedVersion[]> {
  const rows = await db.savedVersions.where('agreementId').equals(agreementId).toArray();
  return rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function getVersion(id: string): Promise<SavedVersion | null> {
  return (await db.savedVersions.get(id)) ?? null;
}

/** The latest version of every agreement, for search. */
export async function latestVersions(agreements: SavedAgreement[]): Promise<SavedVersion[]> {
  const rows = await db.savedVersions.bulkGet(agreements.map((a) => a.latestVersionId));
  return rows.filter((v): v is SavedVersion => v !== undefined);
}

/**
 * Deletes one agreement and all its versions. Consent records stay in the ledger; they lose the link,
 * because a record of a choice is the user's note, separate from the document.
 */
export async function deleteAgreement(id: string): Promise<void> {
  await db.transaction('rw', [db.saved, db.savedVersions, db.consents, db.reminders], async () => {
    await db.savedVersions.where('agreementId').equals(id).delete();
    await db.saved.delete(id);
    const linked = await db.consents.where('agreementId').equals(id).toArray();
    for (const c of linked) {
      const { agreementId: _a, versionId: _v, ...rest } = c;
      await db.consents.put(rest);
    }
    // Reminders are the user's own dates; they stay, without the link.
    const reminders = await db.reminders.where('agreementId').equals(id).toArray();
    for (const r of reminders) {
      const { agreementId: _a, ...rest } = r;
      await db.reminders.put(rest);
    }
  });
  announce();
}

/* ---------------------------------------------------------------- consent ledger */

export interface ConsentInput {
  /** Address or domain of the site. */
  site: string;
  subject: ConsentRecord['subject'];
  choice: ConsentChoice;
  provenance: ConsentRecord['provenance'];
  note?: string;
  controlLabel?: string;
  agreementId?: string;
  versionId?: string;
}

/** Records a consent choice the user confirmed, or a click Specter observed and the user chose to save. */
export async function addConsent(input: ConsentInput, now = new Date()): Promise<ConsentRecord> {
  const domain = input.site.includes('://') ? domainOf(input.site) : input.site.toLowerCase().replace(/^www\./, '');
  const note = input.note?.trim();
  const record = ConsentRecord.parse({
    id: newId('con'),
    domain: domain || 'unknown',
    recordedAt: now.toISOString(),
    subject: input.subject,
    choice: input.choice,
    provenance: input.provenance,
    ...(note ? { note: note.slice(0, 500) } : {}),
    ...(input.controlLabel ? { controlLabel: input.controlLabel.slice(0, 80) } : {}),
    ...(input.agreementId ? { agreementId: input.agreementId } : {}),
    ...(input.versionId ? { versionId: input.versionId } : {}),
  });
  await db.consents.put(record);
  announce();
  return record;
}

/** The consent ledger, newest first. */
export async function listConsents(): Promise<ConsentRecord[]> {
  return (await db.consents.orderBy('recordedAt').reverse().toArray()) as ConsentRecord[];
}

export async function consentsForAgreement(agreementId: string): Promise<ConsentRecord[]> {
  const rows = await db.consents.where('agreementId').equals(agreementId).toArray();
  return rows.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

export async function deleteConsent(id: string): Promise<void> {
  await db.consents.delete(id);
  announce();
}

/* ---------------------------------------------------------------- your data */

export interface GraveyardCounts {
  agreements: number;
  versions: number;
  consents: number;
  reminders: number;
}

export async function counts(): Promise<GraveyardCounts> {
  const [agreements, versions, consents, reminders] = await Promise.all([
    db.saved.count(),
    db.savedVersions.count(),
    db.consents.count(),
    db.reminders.count(),
  ]);
  return { agreements, versions, consents, reminders };
}

/** Everything saved, as the Export JSON file holds it. No keys, no settings. */
export async function exportAll(now = new Date()): Promise<GraveyardExport> {
  const [agreements, versions, consents, reminders] = await Promise.all([
    db.saved.toArray(),
    db.savedVersions.toArray(),
    db.consents.toArray(),
    db.reminders.toArray(),
  ]);
  return GraveyardExport.parse({
    format: 'specter-graveyard',
    version: 1,
    exportedAt: now.toISOString(),
    agreements,
    versions,
    consents,
    reminders,
  });
}

/** File name for an export, with the date: specter-graveyard-2026-10-31.json. */
export function exportFileName(now = new Date()): string {
  return `specter-graveyard-${now.toISOString().slice(0, 10)}.json`;
}

/** Downloads the export from an extension page. Needs no permission: a link to a local blob. */
export async function downloadExport(): Promise<void> {
  const data = await exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName();
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Deletes every saved agreement, version, consent record and reminder. Settings and keys are not touched. */
export async function deleteAll(): Promise<void> {
  const reminderIds = (await db.reminders.toCollection().primaryKeys()) as string[];
  await db.transaction('rw', [db.saved, db.savedVersions, db.consents, db.reminders], async () => {
    await Promise.all([db.saved.clear(), db.savedVersions.clear(), db.consents.clear(), db.reminders.clear()]);
  });
  await clearReminderAlarms(reminderIds);
  announce();
}

/** Approximate bytes used by this extension's storage, or null when the browser does not say. */
export async function storageUsed(): Promise<number | null> {
  try {
    const estimate = await navigator.storage?.estimate?.();
    return typeof estimate?.usage === 'number' ? estimate.usage : null;
  } catch {
    return null;
  }
}
